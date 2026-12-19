/**
 * Translation between the OpenAI / Anthropic chat wire formats and the platform's own
 * request model. Only plain text chat is supported; anything else is rejected explicitly
 * instead of being dropped silently.
 */
export class CompatError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}

export interface CompatChat {
  requestedModel: string;
  selection: Record<string, unknown>;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  parameters: Record<string, number>;
  stream: boolean;
}

export interface CompatOutcome {
  text: string;
  finishReason: string | undefined;
  inputTokens: number;
  outputTokens: number;
  providerKey: string;
  modelKey: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const unsupported = (what: string) => new CompatError(400, "unsupported_feature", `${what} is not supported by this gateway yet`);

/** "auto" (or any name without a slash) lets the router choose; "provider/model" pins one model. */
export function parseModelSelector(model: unknown): Record<string, unknown> {
  if (typeof model !== "string" || model.length === 0 || model.length > 200) throw new CompatError(400, "invalid_request_error", "model is required");
  const slash = model.indexOf("/");
  if (slash > 0 && slash < model.length - 1) return { providerKey: model.slice(0, slash), modelKey: model.slice(slash + 1) };
  return {};
}

function textOf(content: unknown, where: string): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((part) => {
      if (isRecord(part) && part.type === "text" && typeof part.text === "string") return part.text;
      throw unsupported(`Non-text content in ${where}`);
    }).join("");
  }
  throw new CompatError(400, "invalid_request_error", `Invalid content in ${where}`);
}

function numberParameter(body: Record<string, unknown>, from: string, to: string, out: Record<string, number>, min: number, max: number) {
  const value = body[from];
  if (value === undefined || value === null) return;
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new CompatError(400, "invalid_request_error", `${from} is out of range`);
  }
  out[to] = value;
}

function rejectIfPresent(body: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = body[key];
    if (value === undefined || value === null) continue;
    if (Array.isArray(value) && value.length === 0) continue;
    throw unsupported(key === "tools" || key === "functions" ? "Tool calling" : `Parameter "${key}"`);
  }
}

export function fromOpenAI(raw: unknown): CompatChat {
  if (!isRecord(raw)) throw new CompatError(400, "invalid_request_error", "Body must be a JSON object");
  rejectIfPresent(raw, ["tools", "functions", "tool_choice", "function_call", "response_format", "n", "audio", "modalities"]);
  if (!Array.isArray(raw.messages) || raw.messages.length === 0 || raw.messages.length > 500) {
    throw new CompatError(400, "invalid_request_error", "messages must be a non-empty array");
  }
  const messages = raw.messages.map((entry) => {
    if (!isRecord(entry)) throw new CompatError(400, "invalid_request_error", "Invalid message");
    if (entry.tool_calls !== undefined || entry.function_call !== undefined) throw unsupported("Tool calling");
    const role = entry.role === "developer" ? "system" : entry.role;
    if (role === "tool" || role === "function") throw unsupported("Tool calling");
    if (role !== "system" && role !== "user" && role !== "assistant") throw new CompatError(400, "invalid_request_error", "Invalid message role");
    return { role, content: textOf(entry.content, "message") } as CompatChat["messages"][number];
  });
  const parameters: Record<string, number> = {};
  const limit = raw.max_completion_tokens ?? raw.max_tokens;
  if (limit !== undefined && limit !== null) {
    if (typeof limit !== "number" || !Number.isSafeInteger(limit) || limit <= 0) throw new CompatError(400, "invalid_request_error", "max_tokens must be a positive integer");
    parameters.max_tokens = limit;
  }
  numberParameter(raw, "temperature", "temperature", parameters, 0, 2);
  numberParameter(raw, "top_p", "top_p", parameters, 0, 1);
  return { requestedModel: String(raw.model), selection: parseModelSelector(raw.model), messages, parameters, stream: raw.stream === true };
}

export function fromAnthropic(raw: unknown): CompatChat {
  if (!isRecord(raw)) throw new CompatError(400, "invalid_request_error", "Body must be a JSON object");
  rejectIfPresent(raw, ["tools", "tool_choice", "thinking", "mcp_servers", "container"]);
  if (!Array.isArray(raw.messages) || raw.messages.length === 0 || raw.messages.length > 500) {
    throw new CompatError(400, "invalid_request_error", "messages must be a non-empty array");
  }
  const maxTokens = raw.max_tokens;
  if (typeof maxTokens !== "number" || !Number.isSafeInteger(maxTokens) || maxTokens <= 0) {
    throw new CompatError(400, "invalid_request_error", "max_tokens is required and must be a positive integer");
  }
  const messages: CompatChat["messages"] = [];
  if (raw.system !== undefined && raw.system !== null) {
    const system = textOf(raw.system, "system");
    if (system) messages.push({ role: "system", content: system });
  }
  for (const entry of raw.messages) {
    if (!isRecord(entry) || (entry.role !== "user" && entry.role !== "assistant")) throw new CompatError(400, "invalid_request_error", "Invalid message role");
    messages.push({ role: entry.role, content: textOf(entry.content, "message") });
  }
  const parameters: Record<string, number> = { max_tokens: maxTokens };
  numberParameter(raw, "temperature", "temperature", parameters, 0, 1);
  numberParameter(raw, "top_p", "top_p", parameters, 0, 1);
  return { requestedModel: String(raw.model), selection: parseModelSelector(raw.model), messages, parameters, stream: raw.stream === true };
}

export function outcomeText(output: unknown): string {
  if (typeof output === "string") return output;
  if (output === null || output === undefined) return "";
  return JSON.stringify(output);
}

const openAIFinish = (reason: string | undefined) => (reason === "length" ? "length" : "stop");
const anthropicStop = (reason: string | undefined) => (reason === "length" || reason === "max_tokens" ? "max_tokens" : "end_turn");
const sse = (event: string | undefined, data: unknown) => `${event ? `event: ${event}\n` : ""}data: ${typeof data === "string" ? data : JSON.stringify(data)}\n\n`;

export function openAIResponse(id: string, created: number, model: string, outcome: CompatOutcome) {
  return {
    id, object: "chat.completion", created, model,
    choices: [{ index: 0, message: { role: "assistant", content: outcome.text }, finish_reason: openAIFinish(outcome.finishReason) }],
    usage: { prompt_tokens: outcome.inputTokens, completion_tokens: outcome.outputTokens, total_tokens: outcome.inputTokens + outcome.outputTokens },
  };
}

/** The platform completes the call first; the stream replays the finished answer in the expected event shape. */
export function openAIStream(id: string, created: number, model: string, outcome: CompatOutcome): string[] {
  const base = { id, object: "chat.completion.chunk", created, model };
  return [
    sse(undefined, { ...base, choices: [{ index: 0, delta: { role: "assistant", content: "" }, finish_reason: null }] }),
    ...(outcome.text ? [sse(undefined, { ...base, choices: [{ index: 0, delta: { content: outcome.text }, finish_reason: null }] })] : []),
    sse(undefined, { ...base, choices: [{ index: 0, delta: {}, finish_reason: openAIFinish(outcome.finishReason) }],
      usage: { prompt_tokens: outcome.inputTokens, completion_tokens: outcome.outputTokens, total_tokens: outcome.inputTokens + outcome.outputTokens } }),
    sse(undefined, "[DONE]"),
  ];
}

export function anthropicResponse(id: string, model: string, outcome: CompatOutcome) {
  return {
    id, type: "message", role: "assistant", model,
    content: [{ type: "text", text: outcome.text }],
    stop_reason: anthropicStop(outcome.finishReason), stop_sequence: null,
    usage: { input_tokens: outcome.inputTokens, output_tokens: outcome.outputTokens },
  };
}

export function anthropicStream(id: string, model: string, outcome: CompatOutcome): string[] {
  return [
    sse("message_start", { type: "message_start", message: { id, type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: outcome.inputTokens, output_tokens: 0 } } }),
    sse("content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }),
    ...(outcome.text ? [sse("content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: outcome.text } })] : []),
    sse("content_block_stop", { type: "content_block_stop", index: 0 }),
    sse("message_delta", { type: "message_delta", delta: { stop_reason: anthropicStop(outcome.finishReason), stop_sequence: null }, usage: { output_tokens: outcome.outputTokens } }),
    sse("message_stop", { type: "message_stop" }),
  ];
}

export function openAIErrorBody(error: CompatError) {
  return { error: { message: error.message, type: error.code === "unsupported_feature" ? "invalid_request_error" : error.code, code: error.code } };
}
export function anthropicErrorBody(error: CompatError) {
  const type = error.status === 401 ? "authentication_error" : error.status === 403 ? "permission_error" : error.status === 404 ? "not_found_error" : error.status === 429 ? "rate_limit_error" : error.status >= 500 ? "api_error" : "invalid_request_error";
  return { type: "error", error: { type, message: error.message } };
}
