import { lookup } from "node:dns/promises";
import type { ProviderAdapter, ProviderExecutionRequest, ProviderExecutionResult } from "./provider.types";
import { array, isRecord, object, requestPinnedDestination, resolveSafeProviderDestination } from "./openai-compatible.adapter";

/**
 * Shared transport for the native paid-provider adapters. HTTPS only, public
 * destinations only (DNS-pinned, same SSRF protection as the OpenAI-compatible adapter),
 * no redirects, response capped at 5 MiB. Unlike the free adapter the timeout is
 * configurable because long generations legitimately exceed 15 s.
 */
abstract class NativeChatAdapter implements ProviderAdapter {
  readonly providerKey: string;
  protected readonly baseUrl: URL;

  constructor(
    providerKey: string,
    baseUrl: string,
    protected readonly timeoutMs = 120_000,
    private readonly resolveHost: (hostname: string) => Promise<string[]> = async (hostname) =>
      (await lookup(hostname, { all: true, verbatim: true })).map((entry) => entry.address),
  ) {
    if (!/^[a-z0-9._-]{2,100}$/.test(providerKey)) throw new Error("PROVIDER_KEY_INVALID");
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 600_000) throw new Error("PROVIDER_TIMEOUT_INVALID");
    const url = new URL(baseUrl);
    if (url.protocol !== "https:") throw new Error("PROVIDER_URL_MUST_USE_HTTPS");
    if (url.username || url.password || url.hash || url.search) throw new Error("PROVIDER_URL_INVALID");
    url.pathname = url.pathname.replace(/\/$/, "");
    this.baseUrl = url;
    this.providerKey = providerKey;
  }

  supports(operation: string): boolean {
    return operation === "CHAT" || operation === "STRUCTURED";
  }

  abstract execute(request: ProviderExecutionRequest, credential: string): Promise<ProviderExecutionResult>;

  protected authHeaders(_credential: string): Record<string, string> { return {}; }

  async discoverModels(credential: string, signal?: AbortSignal): Promise<string[]> {
    const payload = await this.send("GET", "v1/models", undefined, credential, signal);
    return array(payload.data).map((model) => object(model).id).filter((id): id is string => typeof id === "string");
  }

  protected post(path: string, body: unknown, credential: string, signal?: AbortSignal) {
    return this.send("POST", path, body, credential, signal);
  }

  private async send(
    method: "GET" | "POST", path: string, body: unknown, credential: string, signal?: AbortSignal,
  ): Promise<Record<string, unknown>> {
    if (!credential.trim()) throw new Error("PROVIDER_CREDENTIAL_MISSING");
    const url = new URL(`${this.baseUrl.toString().replace(/\/$/, "")}/${path}`);
    let destination: string;
    try {
      destination = (await resolveSafeProviderDestination(url, this.resolveHost, false))[0]!;
    } catch (error) {
      if (error instanceof Error && error.message === "PROVIDER_DESTINATION_NOT_ALLOWED") throw error;
      throw new Error("PROVIDER_DNS_RESOLUTION_FAILED");
    }
    const timeout = AbortSignal.timeout(this.timeoutMs);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    let response: { status: number; body: string };
    try {
      response = await requestPinnedDestination(
        url, destination, method,
        { ...this.authHeaders(credential), ...(method === "POST" ? { "content-type": "application/json" } : {}) },
        method === "POST" ? JSON.stringify(body) : undefined, combined, this.timeoutMs,
      );
    } catch (error) {
      if (signal?.aborted || timeout.aborted) throw new Error("PROVIDER_TIMEOUT");
      throw new Error("PROVIDER_NETWORK_ERROR", { cause: error });
    }
    if (response.status < 200 || response.status >= 300) {
      throw new Error(
        response.status === 401 || response.status === 403 ? "PROVIDER_AUTHENTICATION_FAILED"
          : response.status === 429 ? "PROVIDER_RATE_LIMITED"
          : response.status === 529 || response.status >= 500 ? "PROVIDER_UPSTREAM_UNAVAILABLE"
          : "PROVIDER_REQUEST_REJECTED",
      );
    }
    let parsed: unknown;
    try { parsed = JSON.parse(response.body); } catch { throw new Error("PROVIDER_RESPONSE_INVALID"); }
    if (!isRecord(parsed)) throw new Error("PROVIDER_RESPONSE_INVALID");
    return parsed;
  }
}

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  return array(content).map((part) => {
    const record = object(part);
    return typeof record.text === "string" ? record.text : "";
  }).join("");
}

function tokens(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

/** Anthropic Messages API: POST /v1/messages (x-api-key, anthropic-version, max_tokens required). */
export class AnthropicMessagesAdapter extends NativeChatAdapter {
  constructor(providerKey: string, baseUrl: string, timeoutMs?: number, private readonly apiVersion = "2023-06-01") {
    super(providerKey, baseUrl, timeoutMs);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(apiVersion)) throw new Error("PROVIDER_API_VERSION_INVALID");
  }

  protected override authHeaders(credential: string) {
    return { "x-api-key": credential, "anthropic-version": this.apiVersion };
  }

  async execute(request: ProviderExecutionRequest, credential: string): Promise<ProviderExecutionResult> {
    if (!this.supports(request.operation)) throw new Error("PROVIDER_OPERATION_UNSUPPORTED");
    if (request.tools?.length || request.messages?.some((message) => message.toolCalls?.length || message.toolCallId)) {
      throw new Error("PROVIDER_TOOLS_UNSUPPORTED");
    }
    if (!request.messages?.length) throw new Error("PROVIDER_MESSAGES_REQUIRED");
    const system = request.messages.filter((m) => m.role === "system").map((m) => textOf(m.content)).join("\n\n");
    const messages = request.messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role, content: m.content }));
    if (!messages.length) throw new Error("PROVIDER_MESSAGES_REQUIRED");
    const { max_tokens, max_completion_tokens, ...rest } = request.parameters;
    const maxTokens = max_tokens ?? max_completion_tokens;
    // Anthropic requires max_tokens; an explicit limit is also what bounds the cost.
    if (typeof maxTokens !== "number" || !Number.isInteger(maxTokens) || maxTokens <= 0) throw new Error("PROVIDER_MAX_TOKENS_REQUIRED");
    const { stream: _stream, tools: _tools, tool_choice: _toolChoice, ...safe } = rest;
    const payload = await this.post("v1/messages", {
      ...safe,
      model: request.model,
      max_tokens: maxTokens,
      messages,
      ...(system ? { system } : {}),
    }, credential, request.signal);
    const usage = object(payload.usage);
    const input = tokens(usage.input_tokens);
    const output = tokens(usage.output_tokens);
    return {
      output: array(payload.content).map((block) => {
        const record = object(block);
        return record.type === "text" && typeof record.text === "string" ? record.text : "";
      }).join(""),
      ...(typeof payload.id === "string" ? { providerRequestId: payload.id } : {}),
      ...(typeof payload.stop_reason === "string" ? { finishReason: payload.stop_reason } : {}),
      ...(input !== undefined || output !== undefined
        ? { usage: {
            ...(input !== undefined ? { inputTokens: input } : {}),
            ...(output !== undefined ? { outputTokens: output } : {}),
            ...(input !== undefined && output !== undefined ? { totalTokens: input + output } : {}),
          } }
        : {}),
    };
  }
}

/** OpenAI Responses API: POST /v1/responses (Bearer). Stored responses and tools are disabled. */
export class OpenAIResponsesAdapter extends NativeChatAdapter {
  protected override authHeaders(credential: string) {
    return { authorization: `Bearer ${credential}` };
  }

  async execute(request: ProviderExecutionRequest, credential: string): Promise<ProviderExecutionResult> {
    if (!this.supports(request.operation)) throw new Error("PROVIDER_OPERATION_UNSUPPORTED");
    if (request.tools?.length || request.messages?.some((message) => message.toolCalls?.length || message.toolCallId)) {
      throw new Error("PROVIDER_TOOLS_UNSUPPORTED");
    }
    if (!request.messages?.length) throw new Error("PROVIDER_MESSAGES_REQUIRED");
    const { max_tokens, max_completion_tokens, max_output_tokens, ...rest } = request.parameters;
    const limit = max_output_tokens ?? max_tokens ?? max_completion_tokens;
    if (typeof limit !== "number" || !Number.isInteger(limit) || limit <= 0) throw new Error("PROVIDER_MAX_TOKENS_REQUIRED");
    const { stream: _stream, tools: _tools, tool_choice: _toolChoice, store: _store, ...safe } = rest;
    const payload = await this.post("v1/responses", {
      ...safe,
      model: request.model,
      input: request.messages.map((m) => ({ role: m.role === "tool" ? "user" : m.role, content: m.content })),
      max_output_tokens: limit,
      store: false,
    }, credential, request.signal);
    const text = typeof payload.output_text === "string"
      ? payload.output_text
      : array(payload.output).map((item) => array(object(item).content).map((part) => {
          const record = object(part);
          return typeof record.text === "string" ? record.text : "";
        }).join("")).join("");
    const usage = object(payload.usage);
    const input = tokens(usage.input_tokens);
    const output = tokens(usage.output_tokens);
    return {
      output: text,
      ...(typeof payload.id === "string" ? { providerRequestId: payload.id } : {}),
      ...(typeof payload.status === "string" ? { finishReason: payload.status } : {}),
      ...(input !== undefined || output !== undefined
        ? { usage: {
            ...(input !== undefined ? { inputTokens: input } : {}),
            ...(output !== undefined ? { outputTokens: output } : {}),
            ...(input !== undefined && output !== undefined ? { totalTokens: input + output } : {}),
          } }
        : {}),
    };
  }
}

