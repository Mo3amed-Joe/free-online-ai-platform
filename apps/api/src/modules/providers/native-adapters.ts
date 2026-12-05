import type { ProviderAdapter, ProviderExecutionRequest, ProviderExecutionResult, ProviderStreamEvent } from "./provider.types";
import { SafeHttpClient, array, isRecord, object } from "./safe-http";
import type { FetchLike, HostResolver } from "./safe-http";
import { parseAwsCredentials, signAwsRequest } from "./aws-sigv4";

/**
 * Native adapters call each vendor's own documented API instead of an OpenAI-compatible shim.
 * They were written from the vendors' public API documentation and are exercised only against mock
 * upstreams in this repository: no adapter here has been verified against the real service.
 * Only text chat is implemented; other operations are reported as unsupported rather than faked.
 */

export interface NativeAdapterOptions {
  fetcher?: FetchLike | undefined;
  resolveHost?: HostResolver | undefined;
  timeoutMs?: number | undefined;
  now?: (() => Date) | undefined;
}

type Message = { role: "system" | "user" | "assistant"; text: string };
type Usage = { inputTokens?: number; outputTokens?: number; totalTokens?: number };

const ALLOWED_PARAMETERS = new Set(["temperature", "top_p", "max_tokens", "stop"]);

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    const parts = content.map((part) => {
      const row = object(part);
      if (row.type === "text" && typeof row.text === "string") return row.text;
      throw new Error("PROVIDER_CONTENT_UNSUPPORTED");
    });
    return parts.join("\n");
  }
  throw new Error("PROVIDER_CONTENT_UNSUPPORTED");
}

function normalize(request: ProviderExecutionRequest): Message[] {
  if (!request.messages?.length) throw new Error("PROVIDER_MESSAGES_REQUIRED");
  return request.messages.map((message) => {
    if (message.role !== "system" && message.role !== "user" && message.role !== "assistant") throw new Error("PROVIDER_ROLE_UNSUPPORTED");
    return { role: message.role, text: textOf(message.content) };
  });
}

function params(request: ProviderExecutionRequest) {
  for (const key of Object.keys(request.parameters)) if (!ALLOWED_PARAMETERS.has(key)) throw new Error("PROVIDER_PARAMETER_UNSUPPORTED");
  const stop = request.parameters.stop;
  return {
    temperature: typeof request.parameters.temperature === "number" ? request.parameters.temperature : undefined,
    topP: typeof request.parameters.top_p === "number" ? request.parameters.top_p : undefined,
    maxTokens: typeof request.parameters.max_tokens === "number" ? request.parameters.max_tokens : undefined,
    stop: Array.isArray(stop) ? stop.filter((s): s is string => typeof s === "string") : typeof stop === "string" ? [stop] : undefined,
  };
}

function cleanUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:") throw new Error("PROVIDER_URL_MUST_USE_HTTPS");
  if (url.username || url.password || url.hash || url.search) throw new Error("PROVIDER_URL_INVALID");
  url.pathname = url.pathname.replace(/\/$/, "");
  return url;
}

function sub(base: URL, path: string): URL {
  return new URL(`${base.toString().replace(/\/$/, "")}/${path.replace(/^\//, "")}`);
}

function num(value: unknown): number | undefined { return typeof value === "number" && Number.isFinite(value) ? value : undefined; }
function usageOf(input: number | undefined, output: number | undefined, total?: number): Usage | undefined {
  const usage: Usage = { ...(input !== undefined ? { inputTokens: input } : {}), ...(output !== undefined ? { outputTokens: output } : {}), ...(total !== undefined ? { totalTokens: total } : input !== undefined && output !== undefined ? { totalTokens: input + output } : {}) };
  return Object.keys(usage).length ? usage : undefined;
}
function parseJson(data: string): Record<string, unknown> | null {
  try { const v = JSON.parse(data) as unknown; return isRecord(v) ? v : null; } catch { return null; }
}

abstract class NativeAdapter implements ProviderAdapter {
  protected readonly http: SafeHttpClient;
  protected readonly base: URL;
  constructor(readonly providerKey: string, baseUrl: string, protected readonly options: NativeAdapterOptions = {}) {
    if (!/^[a-z0-9._-]{2,100}$/.test(providerKey)) throw new Error("PROVIDER_KEY_INVALID");
    this.base = cleanUrl(baseUrl);
    this.http = new SafeHttpClient({ fetcher: options.fetcher, resolveHost: options.resolveHost, ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}) });
  }
  supports(operation: string): boolean { return operation === "CHAT" || operation === "STRUCTURED" || (operation === "CHAT_STREAM" && this.streams); }
  protected streams = true;
  protected requireCredential(credential: string) { if (!credential.trim()) throw new Error("PROVIDER_CREDENTIAL_MISSING"); }
  protected requireChat(request: ProviderExecutionRequest) {
    if (request.operation === "STRUCTURED") throw new Error("PROVIDER_OPERATION_UNSUPPORTED");
    if (request.operation !== "CHAT") throw new Error("PROVIDER_OPERATION_UNSUPPORTED");
  }
  abstract execute(request: ProviderExecutionRequest, credential: string): Promise<ProviderExecutionResult>;
  abstract discoverModels(credential: string, signal?: AbortSignal): Promise<string[]>;
}

// ---- Anthropic Messages API --------------------------------------------------------------------
export class AnthropicAdapter extends NativeAdapter {
  private headers(credential: string) { return { "x-api-key": credential, "anthropic-version": "2023-06-01" }; }
  override supports(operation: string) { return operation === "CHAT" || operation === "CHAT_STREAM"; }
  private body(request: ProviderExecutionRequest, stream: boolean) {
    const messages = normalize(request);
    const system = messages.filter((m) => m.role === "system").map((m) => m.text).join("\n\n");
    const turns = messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role, content: m.text }));
    if (!turns.length) throw new Error("PROVIDER_MESSAGES_REQUIRED");
    const p = params(request);
    return {
      model: request.model, max_tokens: p.maxTokens ?? 1024, messages: turns,
      ...(system ? { system } : {}), ...(p.temperature !== undefined ? { temperature: p.temperature } : {}),
      ...(p.topP !== undefined ? { top_p: p.topP } : {}), ...(p.stop ? { stop_sequences: p.stop } : {}), ...(stream ? { stream: true } : {}),
    };
  }
  async execute(request: ProviderExecutionRequest, credential: string): Promise<ProviderExecutionResult> {
    this.requireCredential(credential); this.requireChat(request);
    const { payload } = await this.http.json("POST", sub(this.base, "messages"), this.headers(credential), this.body(request, false), request.signal);
    const text = array(payload.content).map((block) => { const b = object(block); return b.type === "text" && typeof b.text === "string" ? b.text : ""; }).join("");
    const u = object(payload.usage);
    const usage = usageOf(num(u.input_tokens), num(u.output_tokens));
    return { output: text, ...(typeof payload.id === "string" ? { providerRequestId: payload.id } : {}), ...(typeof payload.stop_reason === "string" ? { finishReason: payload.stop_reason } : {}), ...(usage ? { usage } : {}) };
  }
  async *executeStream(request: ProviderExecutionRequest, credential: string): AsyncGenerator<ProviderStreamEvent> {
    this.requireCredential(credential);
    let input: number | undefined, output: number | undefined, finish: string | undefined, id: string | undefined;
    for await (const event of this.http.sse(sub(this.base, "messages"), this.headers(credential), this.body(request, true), request.signal)) {
      const data = parseJson(event.data); if (!data) continue;
      if (data.type === "message_start") { const m = object(data.message); id = typeof m.id === "string" ? m.id : id; input = num(object(m.usage).input_tokens) ?? input; }
      else if (data.type === "content_block_delta") { const d = object(data.delta); if (d.type === "text_delta" && typeof d.text === "string") yield { type: "delta", text: d.text }; }
      else if (data.type === "message_delta") { finish = typeof object(data.delta).stop_reason === "string" ? (object(data.delta).stop_reason as string) : finish; output = num(object(data.usage).output_tokens) ?? output; }
      else if (data.type === "error") throw new Error("PROVIDER_UPSTREAM_UNAVAILABLE");
    }
    const usage = usageOf(input, output);
    yield { type: "done", ...(finish ? { finishReason: finish } : {}), ...(id ? { providerRequestId: id } : {}), ...(usage ? { usage } : {}) };
  }
  async discoverModels(credential: string, signal?: AbortSignal): Promise<string[]> {
    this.requireCredential(credential);
    const { payload } = await this.http.json("GET", sub(this.base, "models?limit=1000"), this.headers(credential), undefined, signal);
    return array(payload.data).map((m) => object(m).id).filter((id): id is string => typeof id === "string");
  }
}

// ---- Google Gemini (Generative Language API) ----------------------------------------------------
export class GeminiAdapter extends NativeAdapter {
  private headers(credential: string) { return { "x-goog-api-key": credential }; }
  override supports(operation: string) { return operation === "CHAT" || operation === "CHAT_STREAM"; }
  private body(request: ProviderExecutionRequest) {
    const messages = normalize(request);
    const system = messages.filter((m) => m.role === "system").map((m) => m.text).join("\n\n");
    const contents = messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.text }] }));
    if (!contents.length) throw new Error("PROVIDER_MESSAGES_REQUIRED");
    const p = params(request);
    const generationConfig = { ...(p.temperature !== undefined ? { temperature: p.temperature } : {}), ...(p.topP !== undefined ? { topP: p.topP } : {}), ...(p.maxTokens !== undefined ? { maxOutputTokens: p.maxTokens } : {}), ...(p.stop ? { stopSequences: p.stop } : {}) };
    return { contents, ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}), ...(Object.keys(generationConfig).length ? { generationConfig } : {}) };
  }
  private modelPath(model: string) {
    if (!/^[A-Za-z0-9._-]{1,120}$/.test(model)) throw new Error("PROVIDER_MODEL_INVALID");
    return `models/${model}`;
  }
  private textFrom(payload: Record<string, unknown>) {
    const candidate = object(array(payload.candidates)[0]);
    const text = array(object(candidate.content).parts).map((part) => { const t = object(part).text; return typeof t === "string" ? t : ""; }).join("");
    const m = object(payload.usageMetadata);
    return { text, finish: typeof candidate.finishReason === "string" ? candidate.finishReason : undefined, usage: usageOf(num(m.promptTokenCount), num(m.candidatesTokenCount), num(m.totalTokenCount)) };
  }
  async execute(request: ProviderExecutionRequest, credential: string): Promise<ProviderExecutionResult> {
    this.requireCredential(credential); this.requireChat(request);
    const { payload } = await this.http.json("POST", sub(this.base, `${this.modelPath(request.model)}:generateContent`), this.headers(credential), this.body(request), request.signal);
    const { text, finish, usage } = this.textFrom(payload);
    return { output: text, ...(typeof payload.responseId === "string" ? { providerRequestId: payload.responseId } : {}), ...(finish ? { finishReason: finish } : {}), ...(usage ? { usage } : {}) };
  }
  async *executeStream(request: ProviderExecutionRequest, credential: string): AsyncGenerator<ProviderStreamEvent> {
    this.requireCredential(credential);
    let finish: string | undefined; let usage: Usage | undefined; let id: string | undefined;
    for await (const event of this.http.sse(sub(this.base, `${this.modelPath(request.model)}:streamGenerateContent?alt=sse`), this.headers(credential), this.body(request), request.signal)) {
      const data = parseJson(event.data); if (!data) continue;
      const part = this.textFrom(data);
      if (part.text) yield { type: "delta", text: part.text };
      finish = part.finish ?? finish; usage = part.usage ?? usage; id = typeof data.responseId === "string" ? data.responseId : id;
    }
    yield { type: "done", ...(finish ? { finishReason: finish } : {}), ...(id ? { providerRequestId: id } : {}), ...(usage ? { usage } : {}) };
  }
  async discoverModels(credential: string, signal?: AbortSignal): Promise<string[]> {
    this.requireCredential(credential);
    const { payload } = await this.http.json("GET", sub(this.base, "models?pageSize=1000"), this.headers(credential), undefined, signal);
    return array(payload.models).map((m) => {
      const row = object(m);
      const methods = array(row.supportedGenerationMethods);
      return typeof row.name === "string" && methods.includes("generateContent") ? row.name.replace(/^models\//, "") : null;
    }).filter((id): id is string => id !== null);
  }
}

// ---- Cohere v2 ---------------------------------------------------------------------------------
export class CohereAdapter extends NativeAdapter {
  private headers(credential: string) { return { authorization: `Bearer ${credential}` }; }
  override supports(operation: string) { return operation === "CHAT" || operation === "CHAT_STREAM"; }
  private body(request: ProviderExecutionRequest, stream: boolean) {
    const messages = normalize(request).map((m) => ({ role: m.role, content: m.text }));
    const p = params(request);
    return { model: request.model, messages, ...(p.temperature !== undefined ? { temperature: p.temperature } : {}), ...(p.topP !== undefined ? { p: p.topP } : {}), ...(p.maxTokens !== undefined ? { max_tokens: p.maxTokens } : {}), ...(p.stop ? { stop_sequences: p.stop } : {}), ...(stream ? { stream: true } : {}) };
  }
  private usageFrom(value: unknown) { const t = object(object(value).tokens); return usageOf(num(t.input_tokens), num(t.output_tokens)); }
  async execute(request: ProviderExecutionRequest, credential: string): Promise<ProviderExecutionResult> {
    this.requireCredential(credential); this.requireChat(request);
    const { payload } = await this.http.json("POST", sub(this.base, "v2/chat"), this.headers(credential), this.body(request, false), request.signal);
    const text = array(object(payload.message).content).map((block) => { const b = object(block); return b.type === "text" && typeof b.text === "string" ? b.text : ""; }).join("");
    const usage = this.usageFrom(payload.usage);
    return { output: text, ...(typeof payload.id === "string" ? { providerRequestId: payload.id } : {}), ...(typeof payload.finish_reason === "string" ? { finishReason: payload.finish_reason } : {}), ...(usage ? { usage } : {}) };
  }
  async *executeStream(request: ProviderExecutionRequest, credential: string): AsyncGenerator<ProviderStreamEvent> {
    this.requireCredential(credential);
    let finish: string | undefined; let usage: Usage | undefined; let id: string | undefined;
    for await (const event of this.http.sse(sub(this.base, "v2/chat"), this.headers(credential), this.body(request, true), request.signal)) {
      const data = parseJson(event.data); if (!data) continue;
      if (data.type === "message-start") id = typeof data.id === "string" ? data.id : id;
      else if (data.type === "content-delta") { const t = object(object(object(data.delta).message).content).text; if (typeof t === "string") yield { type: "delta", text: t }; }
      else if (data.type === "message-end") { const d = object(data.delta); finish = typeof d.finish_reason === "string" ? d.finish_reason : finish; usage = this.usageFrom(d.usage) ?? usage; }
    }
    yield { type: "done", ...(finish ? { finishReason: finish } : {}), ...(id ? { providerRequestId: id } : {}), ...(usage ? { usage } : {}) };
  }
  async discoverModels(credential: string, signal?: AbortSignal): Promise<string[]> {
    this.requireCredential(credential);
    const { payload } = await this.http.json("GET", sub(this.base, "v1/models?page_size=1000"), this.headers(credential), undefined, signal);
    return array(payload.models).map((m) => object(m).name).filter((n): n is string => typeof n === "string");
  }
}

// ---- Amazon Bedrock (Converse API, SigV4) --------------------------------------------------------
// The stored secret is a JSON document {accessKeyId, secretAccessKey, sessionToken?, region}.
// Streaming (ConverseStream) uses AWS binary event streams and is not implemented.
export class BedrockAdapter extends NativeAdapter {
  protected override streams = false;
  override supports(operation: string) { return operation === "CHAT"; }
  private signed(method: "GET" | "POST", url: URL, credential: string, body: string) {
    const credentials = parseAwsCredentials(credential);
    return { credentials, headers: signAwsRequest({ method, url, service: "bedrock", credentials, body, now: this.options.now?.() ?? new Date(), ...(method === "POST" ? { headers: { "content-type": "application/json" } } : {}) }) };
  }
  async execute(request: ProviderExecutionRequest, credential: string): Promise<ProviderExecutionResult> {
    this.requireCredential(credential); this.requireChat(request);
    if (!/^[A-Za-z0-9._:/-]{1,200}$/.test(request.model)) throw new Error("PROVIDER_MODEL_INVALID");
    const messages = normalize(request);
    const system = messages.filter((m) => m.role === "system").map((m) => ({ text: m.text }));
    const turns = messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role, content: [{ text: m.text }] }));
    if (!turns.length) throw new Error("PROVIDER_MESSAGES_REQUIRED");
    const p = params(request);
    const inferenceConfig = { ...(p.maxTokens !== undefined ? { maxTokens: p.maxTokens } : {}), ...(p.temperature !== undefined ? { temperature: p.temperature } : {}), ...(p.topP !== undefined ? { topP: p.topP } : {}), ...(p.stop ? { stopSequences: p.stop } : {}) };
    const body = JSON.stringify({ messages: turns, ...(system.length ? { system } : {}), ...(Object.keys(inferenceConfig).length ? { inferenceConfig } : {}) });
    const url = sub(this.base, `model/${encodeURIComponent(request.model)}/converse`);
    const { headers } = this.signed("POST", url, credential, body);
    const { payload } = await this.http.json("POST", url, headers, JSON.parse(body), request.signal);
    const text = array(object(object(payload.output).message).content).map((block) => { const t = object(block).text; return typeof t === "string" ? t : ""; }).join("");
    const u = object(payload.usage);
    const usage = usageOf(num(u.inputTokens), num(u.outputTokens), num(u.totalTokens));
    return { output: text, ...(typeof payload.stopReason === "string" ? { finishReason: payload.stopReason } : {}), ...(usage ? { usage } : {}) };
  }
  async discoverModels(credential: string, signal?: AbortSignal): Promise<string[]> {
    this.requireCredential(credential);
    const { credentials } = this.signed("GET", new URL("https://bedrock.us-east-1.amazonaws.com/"), credential, "");
    const url = new URL(`https://bedrock.${credentials.region}.amazonaws.com/foundation-models`);
    const { headers } = this.signed("GET", url, credential, "");
    const { payload } = await this.http.json("GET", url, headers, undefined, signal);
    return array(payload.modelSummaries).map((m) => object(m).modelId).filter((id): id is string => typeof id === "string");
  }
}
