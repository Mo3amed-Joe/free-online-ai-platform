import type { IncomingMessage, ServerResponse } from "node:http";
import type { ProviderStreamEvent } from "../providers/provider.types";
import {
  anthropicEncoder, anthropicErrorBody, anthropicResponse, CompatError, fromAnthropic, fromOpenAI, fromResponses,
  openAIEncoder, openAIErrorBody, openAIResponse, outcomeText, responsesEncoder, responsesResponse,
  type CompatChat, type CompatOutcome, type StreamEncoder, type StreamFinal,
} from "./compat-protocol";

export interface CompatPrincipal { tenantId: string; userId: string; projectId: string }

export interface CompatDeps {
  authenticate(presentedKey: string): Promise<CompatPrincipal | null>;
  /** Re-checks that the key owner still may execute in the project. Throws if not. */
  authorize(principal: CompatPrincipal): Promise<void>;
  execute(raw: unknown, scope: { tenantId: string; projectId: string }): Promise<{
    result: { output: unknown; toolCalls?: Array<{ id: string; name: string; arguments: string }> | undefined; usage?: { inputTokens?: number; outputTokens?: number }; finishReason?: string };
    providerKey: string;
    modelKey: string;
  }>;
  stream(raw: unknown, scope: { tenantId: string; projectId: string }, signal: AbortSignal): Promise<{
    events: AsyncIterable<ProviderStreamEvent> & { close(): Promise<void> };
    providerKey: string;
    modelKey: string;
  }>;
  listModels(principal: CompatPrincipal): Promise<Array<{ providerKey: string | undefined; key: string }>>;
  readJson(request: IncomingMessage): Promise<unknown>;
}

const STATUS: Record<string, number> = {
  UNAUTHENTICATED: 401, FORBIDDEN: 403, PROJECT_ACCESS_DENIED: 403,
  FREE_QUOTA_EXCEEDED: 429, PROVIDER_STREAM_TRUNCATED: 502, PROVIDER_RESPONSE_INVALID: 502, PROVIDER_RESPONSE_TOO_LARGE: 502, PROVIDER_CANCELLED: 499, PROVIDER_RATE_LIMITED: 429, NO_COMPATIBLE_MODEL: 404,
  MODEL_NOT_AVAILABLE: 404, PROVIDER_NOT_FOUND: 404, INVALID_JSON: 400, CONTENT_TYPE_JSON_REQUIRED: 415,
  REQUEST_BODY_TOO_LARGE: 413, PROVIDER_TIMEOUT: 504, PROVIDER_NETWORK_ERROR: 502, PROVIDER_UPSTREAM_UNAVAILABLE: 502,
  MODEL_OUTPUT_LIMIT_EXCEEDED: 400,
};

function toCompatError(error: unknown): CompatError {
  if (error instanceof CompatError) return error;
  const code = (error instanceof Error ? error.message : "").split(":", 1)[0] ?? "";
  const status = STATUS[code];
  // Only known platform codes are echoed; anything else is reported generically.
  return status ? new CompatError(status, code.toLowerCase(), code) : new CompatError(500, "api_error", "Internal gateway error");
}

function presentedKey(request: IncomingMessage): string | undefined {
  const header = request.headers["x-api-key"];
  if (typeof header === "string" && header) return header;
  const authorization = request.headers.authorization;
  return typeof authorization === "string" && authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : undefined;
}

function sendJson(response: ServerResponse, status: number, body: unknown, requestId: string) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Request-Id": requestId });
  response.end(JSON.stringify(body));
}

function routerRequest(chat: CompatChat, requestId: string) {
  return {
    selection: chat.selection,
    operation: "CHAT",
    messages: chat.messages,
    ...(chat.tools.length ? { tools: chat.tools } : {}),
    ...(chat.tools.length && chat.toolChoice ? { toolChoice: chat.toolChoice } : {}),
    parameters: chat.parameters,
    requestId: `compat-${requestId}`,
    maxFallbacks: 2,
    tier: "FREE",
  };
}

/** True streaming: events are encoded and written as the model produces them. */
async function streamOut(
  chat: CompatChat, principal: CompatPrincipal, requestId: string, deps: CompatDeps, response: ServerResponse,
  makeEncoder: (modelName: string) => StreamEncoder,
) {
  const controller = new AbortController();
  response.once("close", () => { if (!response.writableEnded) controller.abort(); });
  const routed = await deps.stream(routerRequest(chat, requestId), { tenantId: principal.tenantId, projectId: principal.projectId }, controller.signal);
  const encoder = makeEncoder(`${routed.providerKey}/${routed.modelKey}`);
  const write = async (chunks: string[]) => {
    for (const chunk of chunks) {
      if (response.destroyed || response.writableEnded) return;
      if (!response.write(chunk)) {
        await new Promise<void>((resolve) => {
          const done = () => { response.off("drain", done); response.off("close", done); resolve(); };
          response.once("drain", done);
          response.once("close", done);
        });
      }
    }
  };
  response.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", Connection: "keep-alive", "X-Accel-Buffering": "no", "X-Request-Id": requestId });
  try {
    await write(encoder.start());
    let final: StreamFinal = {};
    for await (const event of routed.events) {
      if (response.destroyed) break;
      if (event.type === "text") await write(encoder.text(event.text));
      else if (event.type === "toolCallDelta") await write(encoder.toolDelta(event));
      else final = { finishReason: event.finishReason, usage: event.usage };
    }
    await write(encoder.end(final));
  } catch (error) {
    await write(encoder.error(toCompatError(error)));
  } finally {
    await routed.events.close();
    if (!response.writableEnded) response.end();
  }
}

async function run(chat: CompatChat, principal: CompatPrincipal, requestId: string, deps: CompatDeps): Promise<CompatOutcome> {
  const executed = await deps.execute(routerRequest(chat, requestId), { tenantId: principal.tenantId, projectId: principal.projectId });
  return {
    text: outcomeText(executed.result.output),
    toolCalls: executed.result.toolCalls ?? [],
    finishReason: executed.result.finishReason,
    inputTokens: executed.result.usage?.inputTokens ?? 0,
    outputTokens: executed.result.usage?.outputTokens ?? 0,
    providerKey: executed.providerKey,
    modelKey: executed.modelKey,
  };
}

/** Handles /v1/models, /v1/chat/completions, /v1/responses and /v1/messages. Returns false for any other path. */
export async function handleCompat(
  request: IncomingMessage, response: ServerResponse, path: string, method: string, requestId: string, deps: CompatDeps,
): Promise<boolean> {
  const isModels = path === "/v1/models" && method === "GET";
  const isOpenAI = path === "/v1/chat/completions" && method === "POST";
  const isAnthropic = path === "/v1/messages" && method === "POST";
  const isResponses = path === "/v1/responses" && method === "POST";
  if (!isModels && !isOpenAI && !isAnthropic && !isResponses) return false;
  const anthropicDialect = isAnthropic || request.headers["anthropic-version"] !== undefined;
  try {
    const key = presentedKey(request);
    const principal = key ? await deps.authenticate(key) : null;
    if (!principal) throw new CompatError(401, "authentication_error", "Invalid or missing API key");
    await deps.authorize(principal);

    if (isModels) {
      const models = await deps.listModels(principal);
      const created = Math.floor(Date.now() / 1000);
      sendJson(response, 200, {
        object: "list",
        data: [{ id: "auto", object: "model", created, owned_by: "free-online-ai-platform" },
          ...models.map((model) => ({ id: model.providerKey ? `${model.providerKey}/${model.key}` : model.key, object: "model", created, owned_by: model.providerKey ?? "unknown" }))],
      }, requestId);
      return true;
    }

    const body = await deps.readJson(request);
    const chat = isAnthropic ? fromAnthropic(body) : isResponses ? fromResponses(body) : fromOpenAI(body);
    const created = Math.floor(Date.now() / 1000);
    const compact = requestId.replace(/-/g, "");
    if (chat.stream) {
      await streamOut(chat, principal, requestId, deps, response, (modelName) => isAnthropic
        ? anthropicEncoder(`msg_${compact}`, modelName)
        : isResponses ? responsesEncoder(`resp_${compact}`, created, modelName) : openAIEncoder(`chatcmpl-${compact}`, created, modelName));
      return true;
    }
    const outcome = await run(chat, principal, requestId, deps);
    const modelName = `${outcome.providerKey}/${outcome.modelKey}`;
    if (isAnthropic) sendJson(response, 200, anthropicResponse(`msg_${compact}`, modelName, outcome), requestId);
    else if (isResponses) sendJson(response, 200, responsesResponse(`resp_${compact}`, created, modelName, outcome), requestId);
    else sendJson(response, 200, openAIResponse(`chatcmpl-${compact}`, created, modelName, outcome), requestId);
  } catch (error) {
    const compat = toCompatError(error);
    if (response.headersSent) { if (!response.writableEnded) response.end(); return true; }
    sendJson(response, compat.status, anthropicDialect ? anthropicErrorBody(compat) : openAIErrorBody(compat), requestId);
  }
  return true;
}
