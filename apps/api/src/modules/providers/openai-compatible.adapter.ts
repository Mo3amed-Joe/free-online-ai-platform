import type {
  ProviderAdapter,
  ProviderExecutionRequest,
  ProviderExecutionResult,
  FreeLLMAPIUsageSnapshot,
  ProviderStreamEvent,
  ProviderChatMessage,
  ToolCall,
  ToolChoice,
} from "./provider.types";
import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import type { LookupFunction } from "node:net";

type FetchLike = typeof fetch;

export class OpenAICompatibleAdapter implements ProviderAdapter {
  readonly providerKey: string;
  private readonly operations = new Set(["CHAT", "STRUCTURED", "EMBEDDINGS"]);
  private readonly baseUrl: URL;
  private readonly timeoutMs: number;

  constructor(
    providerKey: string,
    baseUrl: string,
    private readonly fetcher?: FetchLike,
    private readonly options: {
      authenticationType?: "BEARER" | "NONE";
      customHeaders?: Record<string, string>;
      allowLocal?: boolean;
      modelDiscoveryQuery?: Record<string, string>;
      timeoutMs?: number;
    } = {},
    private readonly resolveHost: (hostname: string) => Promise<string[]> = async (hostname) =>
      (await lookup(hostname, { all: true, verbatim: true })).map((entry) => entry.address),
  ) {
    if (!/^[a-z0-9._-]{2,100}$/.test(providerKey)) {
      throw new Error("PROVIDER_KEY_INVALID");
    }
    const url = new URL(baseUrl);
    const localEndpoint = isLoopbackHost(url.hostname);
    if (localEndpoint && options.allowLocal !== true) throw new Error("PROVIDER_LOCAL_ENDPOINT_NOT_ALLOWED");
    if (url.protocol !== "https:" && !(url.protocol === "http:" && localEndpoint && options.allowLocal === true)) {
      throw new Error("PROVIDER_URL_MUST_USE_HTTPS");
    }
    if (url.username || url.password || url.hash || url.search) {
      throw new Error("PROVIDER_URL_INVALID");
    }
    if (!optionsSafeHeaders(this.options.customHeaders ?? {})) {
      throw new Error("PROVIDER_HEADERS_INVALID");
    }
    this.timeoutMs = options.timeoutMs !== undefined && options.timeoutMs >= 1_000 && options.timeoutMs <= 300_000 ? options.timeoutMs : 15_000;
    this.providerKey = providerKey;
    url.pathname = url.pathname.replace(/\/$/, "");
    this.baseUrl = url;
  }

  async execute(
    request: ProviderExecutionRequest,
    credential: string,
  ): Promise<ProviderExecutionResult> {
    if (this.options.authenticationType !== "NONE" && !credential.trim()) {
      throw new Error("PROVIDER_CREDENTIAL_MISSING");
    }

    if (request.operation === "CHAT" || request.operation === "STRUCTURED") {
      if (!request.messages?.length) throw new Error("PROVIDER_MESSAGES_REQUIRED");
      const parameters = { ...request.parameters };
      if (request.operation === "STRUCTURED" && parameters.response_format === undefined) {
        parameters.response_format = { type: "json_object" };
      }
      const envelope = await this.request("chat/completions", chatBody(request, parameters), credential, request.signal);
      const response = envelope.payload;
      const choice = object(array(object(response).choices)[0]);
      const message = object(choice.message);
      const toolCalls = readToolCalls(message.tool_calls);
      const usage = object(response.usage);
      const normalizedUsage = numericUsage(usage);
      const routing = normalizeRoutingMetadata(envelope.headers);
      return {
        output: message.content ?? (toolCalls.length ? "" : message),
        ...(toolCalls.length ? { toolCalls } : {}),
        ...(typeof response.id === "string" ? { providerRequestId: response.id } : {}),
        ...(typeof choice.finish_reason === "string" ? { finishReason: choice.finish_reason } : {}),
        ...(normalizedUsage ? { usage: normalizedUsage } : {}),
        ...(routing ? { routing } : {}),
      };
    }

    if (request.operation === "EMBEDDINGS") {
      if (request.input === undefined) throw new Error("PROVIDER_INPUT_REQUIRED");
      const envelope = await this.request("embeddings", {
        model: request.model,
        input: request.input,
        ...request.parameters,
      }, credential, request.signal);
      const response = envelope.payload;
      const usage = object(response.usage);
      const normalizedUsage = numericUsage(usage);
      const routing = normalizeRoutingMetadata(envelope.headers);
      return {
        output: array(response.data).map((item) => object(item).embedding),
        ...(typeof response.id === "string" ? { providerRequestId: response.id } : {}),
        ...(normalizedUsage ? { usage: normalizedUsage } : {}),
        ...(routing ? { routing } : {}),
      };
    }

    throw new Error("PROVIDER_OPERATION_UNSUPPORTED");
  }

  supports(operation: string): boolean {
    return this.operations.has(operation);
  }

  async stream(request: ProviderExecutionRequest, credential: string): Promise<AsyncGenerator<ProviderStreamEvent, void>> {
    if (this.options.authenticationType !== "NONE" && !credential.trim()) throw new Error("PROVIDER_CREDENTIAL_MISSING");
    if (request.operation !== "CHAT") throw new Error("PROVIDER_OPERATION_UNSUPPORTED");
    if (!request.messages?.length) throw new Error("PROVIDER_MESSAGES_REQUIRED");
    const body = { ...chatBody(request, { ...request.parameters }), stream: true, stream_options: { include_usage: true } };
    const url = new URL(`${this.baseUrl.toString().replace(/\/$/, "")}/chat/completions`);
    let destination: string;
    try {
      destination = (await resolveSafeProviderDestination(url, this.resolveHost, this.options.allowLocal === true))[0]!;
    } catch (error) {
      if (error instanceof Error && error.message === "PROVIDER_DESTINATION_NOT_ALLOWED") throw error;
      throw new Error("PROVIDER_DNS_RESOLUTION_FAILED");
    }
    const headers = {
      ...this.options.customHeaders,
      ...(this.options.authenticationType === "NONE" ? {} : { authorization: `Bearer ${credential}` }),
      "content-type": "application/json",
      accept: "text/event-stream",
    };
    let opened: { status: number; chunks: AsyncIterable<Buffer | Uint8Array>; close(): void };
    try {
      opened = this.fetcher
        ? await openFetchStream(this.fetcher, url, headers, JSON.stringify(body), request.signal)
        : await openPinnedStream(url, destination, headers, JSON.stringify(body), request.signal, this.timeoutMs);
    } catch (error) {
      if (request.signal?.aborted) throw new Error("PROVIDER_TIMEOUT");
      throw new Error("PROVIDER_NETWORK_ERROR", { cause: error });
    }
    if (opened.status < 200 || opened.status >= 300) {
      opened.close();
      throw new Error(statusErrorCode(opened.status));
    }
    return readChatStream(opened, request.signal);
  }

  async discoverModels(credential: string, signal?: AbortSignal): Promise<string[]> {
    const query = new URLSearchParams(this.options.modelDiscoveryQuery ?? {}).toString();
    const response = await this.request(`models${query ? `?${query}` : ""}`, undefined, credential, signal, "GET");
    return array(response.payload.data)
      .map((model) => object(model).id)
      .filter((id): id is string => typeof id === "string");
  }

  async listModels(credential: string, signal?: AbortSignal) {
    return this.discoverModels(credential, signal);
  }

  async getUsage(credential: string, signal?: AbortSignal): Promise<FreeLLMAPIUsageSnapshot> {
    if (this.providerKey !== "freellmapi") throw new Error("PROVIDER_USAGE_UNSUPPORTED");
    const envelope = await this.request("usage", undefined, credential, signal, "GET");
    return parseFreeLLMAPIUsage(envelope.payload);
  }

  private async request(
    path: string,
    body: unknown,
    credential: string,
    signal?: AbortSignal,
    method: "GET" | "POST" = "POST",
  ): Promise<{ payload: Record<string, unknown>; headers: Record<string, string> }> {
    const url = new URL(`${this.baseUrl.toString().replace(/\/$/, "")}/${path}`);
    let destination: string;
    try {
      const addresses = await resolveSafeProviderDestination(url, this.resolveHost, this.options.allowLocal === true);
      destination = addresses[0]!;
    } catch (error) {
      if (error instanceof Error && error.message === "PROVIDER_DESTINATION_NOT_ALLOWED") throw error;
      throw new Error("PROVIDER_DNS_RESOLUTION_FAILED");
    }
    const headers = {
      ...this.options.customHeaders,
      ...(this.options.authenticationType === "NONE" ? {} : { authorization: `Bearer ${credential}` }),
      ...(method === "POST" ? { "content-type": "application/json" } : {}),
    };
    const timeoutSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(this.timeoutMs)]) : AbortSignal.timeout(this.timeoutMs);
    let status: number;
    let responseBody: string;
    let responseHeaders: Record<string, string> = {};
    try {
      if (this.fetcher) {
        const response = await this.fetcher(url, {
          method, redirect: "error", headers, signal: timeoutSignal,
          ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
        });
        status = response.status;
        responseBody = await response.text();
        responseHeaders = Object.fromEntries(response.headers.entries());
      } else {
        const response = await requestPinnedDestination(url, destination, method, headers, method === "POST" ? JSON.stringify(body) : undefined, timeoutSignal, this.timeoutMs);
        status = response.status;
        responseBody = response.body;
        responseHeaders = response.headers;
      }
    } catch (error) {
      if (signal?.aborted || timeoutSignal.aborted) throw new Error("PROVIDER_TIMEOUT");
      throw new Error("PROVIDER_NETWORK_ERROR", { cause: error });
    }

    if (status < 200 || status >= 300) throw new Error(statusErrorCode(status));

    let parsed: unknown;
    try {
      parsed = JSON.parse(responseBody) as unknown;
    } catch {
      throw new Error("PROVIDER_RESPONSE_INVALID");
    }
    if (!isRecord(parsed)) throw new Error("PROVIDER_RESPONSE_INVALID");
    return { payload: parsed, headers: responseHeaders };
  }
}

function statusErrorCode(status: number): string {
  return status === 401 || status === 403
    ? "PROVIDER_AUTHENTICATION_FAILED"
    : status === 429
      ? "PROVIDER_RATE_LIMITED"
      : status >= 500
        ? "PROVIDER_UPSTREAM_UNAVAILABLE"
        : "PROVIDER_REQUEST_REJECTED";
}

function chatBody(request: ProviderExecutionRequest, parameters: Record<string, unknown>): Record<string, unknown> {
  if (request.operation === "STRUCTURED" && parameters.response_format === undefined) {
    parameters.response_format = { type: "json_object" };
  }
  return {
    model: request.model,
    messages: (request.messages ?? []).map(toWireMessage),
    ...parameters,
    ...(request.tools?.length ? {
      tools: request.tools.map((tool) => ({
        type: "function",
        function: { name: tool.name, ...(tool.description ? { description: tool.description } : {}), parameters: tool.parameters },
      })),
      ...(request.toolChoice ? { tool_choice: toWireToolChoice(request.toolChoice) } : {}),
    } : {}),
  };
}

const TOOL_NAME = /^[a-zA-Z0-9_.-]{1,64}$/;
const MAX_STREAM_BYTES = 64 * 1024 * 1024;
const MAX_STREAM_LINE = 1024 * 1024;

type OpenedStream = { status: number; chunks: AsyncIterable<Buffer | Uint8Array>; close(): void };

async function openFetchStream(fetcher: FetchLike, url: URL, headers: Record<string, string>, body: string, signal: AbortSignal | undefined): Promise<OpenedStream> {
  const response = await fetcher(url, { method: "POST", redirect: "error", headers, body, ...(signal ? { signal } : {}) });
  const reader = response.body?.getReader();
  return {
    status: response.status,
    close: () => { void reader?.cancel().catch(() => undefined); },
    chunks: (async function* () {
      if (!reader) return;
      for (;;) {
        const next = await reader.read();
        if (next.done) return;
        yield next.value;
      }
    })(),
  };
}

/** Same destination pinning as requestPinnedDestination, but resolves on response headers and exposes the body as a stream. */
export async function openPinnedStream(
  url: URL, address: string, headers: Record<string, string>, body: string, signal: AbortSignal | undefined, idleTimeoutMs: number,
): Promise<OpenedStream> {
  const request = url.protocol === "https:" ? httpsRequest : httpRequest;
  const pinnedLookup: LookupFunction = (_hostname, options, callback) => {
    const family = isIP(address);
    if (options.all) callback(null, [{ address, family }]);
    else callback(null, address, family);
  };
  return await new Promise((resolve, reject) => {
    const outgoing = request(url, { method: "POST", headers, lookup: pinnedLookup, agent: false, ...(signal ? { signal } : {}), timeout: idleTimeoutMs }, (incoming) => {
      incoming.on("error", () => undefined);
      resolve({ status: incoming.statusCode ?? 0, chunks: incoming, close: () => incoming.destroy() });
    });
    outgoing.once("error", reject);
    // Socket inactivity timeout: a stream may run long, but it may not go silent.
    outgoing.once("timeout", () => outgoing.destroy(new Error("PROVIDER_TIMEOUT")));
    outgoing.write(body);
    outgoing.end();
  });
}

async function* readChatStream(opened: OpenedStream, signal: AbortSignal | undefined): AsyncGenerator<ProviderStreamEvent, void> {
  const decoder = new TextDecoder();
  const invalidNames = new Set<number>();
  let buffer = "";
  let bytes = 0;
  let finishReason: string | undefined;
  let usage: ReturnType<typeof numericUsage>;
  let finished = false;
  const handle = (line: string): ProviderStreamEvent[] => {
    if (!line.startsWith("data:")) return [];
    const data = line.slice(5).trim();
    if (!data) return [];
    if (data === "[DONE]") { finished = true; return []; }
    let parsed: unknown;
    try { parsed = JSON.parse(data); } catch { throw new Error("PROVIDER_RESPONSE_INVALID"); }
    if (!isRecord(parsed)) throw new Error("PROVIDER_RESPONSE_INVALID");
    if (isRecord(parsed.error)) throw new Error("PROVIDER_UPSTREAM_UNAVAILABLE");
    const found = numericUsage(object(parsed.usage));
    if (found) usage = found;
    const choice = object(array(parsed.choices)[0]);
    const delta = object(choice.delta);
    const events: ProviderStreamEvent[] = [];
    if (typeof delta.content === "string" && delta.content) events.push({ type: "text", text: delta.content });
    for (const raw of array(delta.tool_calls)) {
      const call = object(raw);
      const fn = object(call.function);
      const index = typeof call.index === "number" && Number.isSafeInteger(call.index) && call.index >= 0 && call.index < 128 ? call.index : 0;
      if (typeof fn.name === "string" && !TOOL_NAME.test(fn.name)) invalidNames.add(index);
      if (invalidNames.has(index)) continue;
      events.push({
        type: "toolCallDelta", index,
        ...(typeof call.id === "string" && call.id ? { id: call.id } : {}),
        ...(typeof fn.name === "string" ? { name: fn.name } : {}),
        ...(typeof fn.arguments === "string" ? { arguments: fn.arguments } : {}),
      });
    }
    if (typeof choice.finish_reason === "string") { finishReason = choice.finish_reason; finished = true; }
    return events;
  };
  try {
    for await (const chunk of opened.chunks) {
      bytes += chunk.length;
      if (bytes > MAX_STREAM_BYTES) throw new Error("PROVIDER_RESPONSE_TOO_LARGE");
      buffer += decoder.decode(chunk, { stream: true });
      let newline: number;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, newline).replace(/\r$/, "");
        buffer = buffer.slice(newline + 1);
        for (const event of handle(line)) yield event;
      }
      if (buffer.length > MAX_STREAM_LINE) throw new Error("PROVIDER_RESPONSE_TOO_LARGE");
    }
    if (buffer.trim()) for (const event of handle(buffer.replace(/\r$/, ""))) yield event;
  } catch (error) {
    if (signal?.aborted) throw new Error("PROVIDER_TIMEOUT");
    if (error instanceof Error && error.message.startsWith("PROVIDER_")) throw error;
    throw new Error("PROVIDER_NETWORK_ERROR", { cause: error });
  } finally {
    opened.close();
  }
  if (!finished) throw new Error("PROVIDER_STREAM_TRUNCATED");
  yield { type: "done", ...(finishReason ? { finishReason } : {}), ...(usage ? { usage } : {}) };
}

export async function resolveSafeProviderDestination(
  url: URL,
  resolver: (hostname: string) => Promise<string[]>,
  allowLocal: boolean,
): Promise<string[]> {
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (isLoopbackHost(host)) {
    if (!allowLocal) throw new Error("PROVIDER_DESTINATION_NOT_ALLOWED");
    return [host === "localhost" || host.endsWith(".localhost") ? "127.0.0.1" : host];
  }
  const addresses = isIP(host) ? [host] : await resolver(host);
  if (!addresses.length || addresses.some((address) => !isPublicAddress(address))) {
    throw new Error("PROVIDER_DESTINATION_NOT_ALLOWED");
  }
  return addresses;
}

export async function requestPinnedDestination(
  url: URL,
  address: string,
  method: "GET" | "POST",
  headers: Record<string, string>,
  body: string | undefined,
  signal: AbortSignal,
  timeoutMs = 15_000,
): Promise<{ status: number; body: string; headers: Record<string, string> }> {
  const request = url.protocol === "https:" ? httpsRequest : httpRequest;
  const pinnedLookup: LookupFunction = (_hostname, options, callback) => {
    const family = isIP(address);
    if (options.all) callback(null, [{ address, family }]);
    else callback(null, address, family);
  };
  return await new Promise((resolve, reject) => {
    const requestOptions = { method, headers, lookup: pinnedLookup, agent: false, signal, timeout: timeoutMs };
    const outgoing = request(url, requestOptions, (incoming) => {
      const chunks: Buffer[] = [];
      let bytes = 0;
      incoming.on("data", (chunk: Buffer | string) => {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        bytes += buffer.length;
        if (bytes > 5 * 1024 * 1024) {
          incoming.destroy(new Error("PROVIDER_RESPONSE_TOO_LARGE"));
          return;
        }
        chunks.push(buffer);
      });
      incoming.once("error", reject);
      incoming.once("end", () => {
        const responseHeaders = Object.fromEntries(
          Object.entries(incoming.headers).flatMap(([name, value]) => {
            if (typeof value === "string") return [[name, value]];
            if (Array.isArray(value)) return [[name, value.join(",")]];
            return [];
          }),
        );
        resolve({ status: incoming.statusCode ?? 0, body: Buffer.concat(chunks).toString("utf8"), headers: responseHeaders });
      });
    });
    outgoing.once("error", reject);
    outgoing.once("timeout", () => outgoing.destroy(new Error("PROVIDER_TIMEOUT")));
    if (body !== undefined) outgoing.write(body);
    outgoing.end();
  });
}

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host === "::1") return true;
  return isIP(host) === 4 && host.startsWith("127.");
}

function isPrivateAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const [a = 0, b = 0] = address.split(".").map(Number);
    return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  if (version === 6) {
    const normalized = address.toLowerCase();
    return normalized.startsWith("fc") || normalized.startsWith("fd");
  }
  return false;
}

function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const octets = address.split(".").map(Number);
    const [a = 0, b = 0, c = 0] = octets;
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 192 && b === 88 && c === 99) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && c === 100) ||
      (a === 203 && b === 0 && c === 113));
  }
  if (version === 6) {
    const normalized = address.toLowerCase();
    return (normalized.startsWith("2") || normalized.startsWith("3")) &&
      !normalized.startsWith("2001:db8:") &&
      !normalized.startsWith("2001:10:");
  }
  return false;
}

function parseFreeLLMAPIUsage(value: Record<string, unknown>): FreeLLMAPIUsageSnapshot {
  const month = value.month, resetsAt = value.resetsAt, requests = value.requests, tokens = value.tokens;
  if (typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ||
      typeof resetsAt !== "string" || !Number.isFinite(Date.parse(resetsAt)) ||
      !Number.isSafeInteger(requests) || (requests as number) < 0 ||
      !Number.isSafeInteger(tokens) || (tokens as number) < 0 ||
      !Array.isArray(value.byPlatform) || !Array.isArray(value.byKey) ||
      value.byPlatform.length > 500 || value.byKey.length > 5000) throw new Error("PROVIDER_USAGE_RESPONSE_INVALID");
  const byPlatform = value.byPlatform.map((entry) => {
    const row = object(entry);
    if (typeof row.platform !== "string" || row.platform.length > 120 ||
        !Number.isSafeInteger(row.requests) || (row.requests as number) < 0 ||
        !Number.isSafeInteger(row.tokens) || (row.tokens as number) < 0) throw new Error("PROVIDER_USAGE_RESPONSE_INVALID");
    return { platform: row.platform, requests: row.requests as number, tokens: row.tokens as number };
  });
  const byKey = value.byKey.map((entry) => {
    const row = object(entry);
    const validCap = (item: unknown) => item === null || (Number.isSafeInteger(item) && (item as number) >= 0);
    if (!Number.isSafeInteger(row.keyId) || (row.keyId as number) < 0 ||
        typeof row.platform !== "string" || row.platform.length > 120 ||
        typeof row.label !== "string" || row.label.length > 200 || typeof row.enabled !== "boolean" ||
        !Number.isSafeInteger(row.requests) || (row.requests as number) < 0 ||
        !Number.isSafeInteger(row.tokens) || (row.tokens as number) < 0 ||
        !validCap(row.requestCap) || !validCap(row.tokenCap)) throw new Error("PROVIDER_USAGE_RESPONSE_INVALID");
    return {
      keyId: row.keyId as number, platform: row.platform, label: row.label, enabled: row.enabled,
      requests: row.requests as number, tokens: row.tokens as number,
      requestCap: row.requestCap as number | null, tokenCap: row.tokenCap as number | null,
    };
  });
  return { month, resetsAt, requests: requests as number, tokens: tokens as number, byPlatform, byKey };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function object(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

export function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function numericUsage(usage: Record<string, unknown>) {
  const result = {
    ...(typeof usage.prompt_tokens === "number" ? { inputTokens: usage.prompt_tokens } : {}),
    ...(typeof usage.completion_tokens === "number" ? { outputTokens: usage.completion_tokens } : {}),
    ...(typeof usage.total_tokens === "number" ? { totalTokens: usage.total_tokens } : {}),
  };
  return Object.keys(result).length ? result : undefined;
}

function optionsSafeHeaders(headers: Record<string, string>): boolean {
  return Object.entries(headers).every(([name, value]) =>
    !/(authorization|api[-_]?key|token|secret|cookie|host|content-length|content-type|connection|transfer-encoding|proxy)/i.test(name) &&
    !/[\r\n]/.test(value),
  );
}


function normalizeRoutingMetadata(headers: Record<string, string>) {
  const routedVia = safeRoutingHeader(headers["x-routed-via"], 200);
  const fallbackTrail = safeFallbackTrail(headers["x-fallback-trail"], 1000);
  const rawAttempts = headers["x-fallback-attempts"];
  const fallbackAttempts = rawAttempts !== undefined && /^\d{1,2}$/.test(rawAttempts)
    ? Number(rawAttempts)
    : undefined;
  const boundedFallbackAttempts = fallbackAttempts !== undefined && fallbackAttempts <= 20
    ? fallbackAttempts
    : undefined;
  const result = {
    ...(routedVia ? { routedVia } : {}),
    ...(boundedFallbackAttempts !== undefined ? { fallbackAttempts: boundedFallbackAttempts } : {}),
    ...(fallbackTrail ? { fallbackTrail } : {}),
  };
  return Object.keys(result).length ? result : undefined;
}

function safeRoutingHeader(value: string | undefined, maxLength: number): string | undefined {
  if (!value) return undefined;
  const normalized = value.trim();
  if (normalized.length > maxLength || !/^[a-zA-Z0-9][a-zA-Z0-9._:/-]*$/.test(normalized)) return undefined;
  return normalized;
}

function safeFallbackTrail(value: string | undefined, maxLength: number): string | undefined {
  if (!value) return undefined;
  const normalized = value.trim();
  if (normalized.length > maxLength ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._:/-]*(?:\s*(?:,|->)\s*[a-zA-Z0-9][a-zA-Z0-9._:/-]*)*$/.test(normalized)) {
    return undefined;
  }
  return normalized;
}

export function toWireMessage(message: ProviderChatMessage): Record<string, unknown> {
  if (message.role === "tool") return { role: "tool", tool_call_id: message.toolCallId, content: message.content ?? "" };
  if (message.role === "assistant" && message.toolCalls?.length) {
    return {
      role: "assistant",
      content: message.content ?? null,
      tool_calls: message.toolCalls.map((call) => ({ id: call.id, type: "function", function: { name: call.name, arguments: call.arguments } })),
    };
  }
  return { role: message.role, content: message.content };
}

export function toWireToolChoice(choice: ToolChoice): unknown {
  return typeof choice === "string" ? choice : { type: "function", function: { name: choice.name } };
}

/** Keeps only well-formed tool calls; a malformed one is dropped rather than forwarded to the caller. */
export function readToolCalls(value: unknown): ToolCall[] {
  const calls: ToolCall[] = [];
  for (const entry of array(value)) {
    const call = object(entry);
    const fn = object(call.function);
    if (typeof call.id === "string" && call.id && typeof fn.name === "string" && /^[a-zA-Z0-9_.-]{1,64}$/.test(fn.name) && typeof fn.arguments === "string") {
      calls.push({ id: call.id.slice(0, 200), name: fn.name, arguments: fn.arguments });
    }
  }
  return calls;
}
