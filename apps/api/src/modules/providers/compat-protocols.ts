import { randomUUID } from "node:crypto";
import type { ProviderStreamEvent } from "./provider.types";

/**
 * Wire-format translation for coding clients that speak Anthropic's /v1/messages or OpenAI's /v1/responses.
 * Pure functions: no I/O, no credentials. Every request is converted into the platform's own gateway request,
 * so the free-only policy, health checks, quota and audit all still apply. Text only: tool calls, images and
 * other content blocks are rejected with an explicit error instead of being silently dropped.
 */

export interface CompatChat {
  model: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  parameters: Record<string, unknown>;
  stream: boolean;
}

export class CompatError extends Error {
  constructor(readonly code: string, message: string) { super(message); }
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});

function blocksToText(content: unknown, textTypes: string[]): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) throw new CompatError("CONTENT_UNSUPPORTED", "Message content must be a string or text blocks");
  return content.map((block) => {
    const b = obj(block);
    if (typeof b.type === "string" && textTypes.includes(b.type) && typeof b.text === "string") return b.text;
    throw new CompatError("CONTENT_UNSUPPORTED", `Content block type "${String(b.type)}" is not supported (text only)`);
  }).join("\n");
}

function rejectUnsupported(body: Obj, names: string[]) {
  for (const name of names) if (body[name] !== undefined && body[name] !== null && !(Array.isArray(body[name]) && (body[name] as unknown[]).length === 0)) throw new CompatError("FEATURE_UNSUPPORTED", `"${name}" is not supported`);
}

function commonParameters(body: Obj, maxName: string, stopName?: string) {
  const parameters: Record<string, unknown> = {};
  if (typeof body[maxName] === "number") parameters.max_tokens = body[maxName];
  if (typeof body.temperature === "number") parameters.temperature = body.temperature;
  if (typeof body.top_p === "number") parameters.top_p = body.top_p;
  if (stopName && Array.isArray(body[stopName])) parameters.stop = (body[stopName] as unknown[]).filter((s): s is string => typeof s === "string");
  return parameters;
}

/** "auto" lets the platform choose; "providerKey/modelKey" pins an explicit provider connection. */
export function parseCompatModel(model: unknown): { auto: true } | { auto: false; providerKey: string; modelKey: string } {
  if (typeof model !== "string" || !model) throw new CompatError("MODEL_REQUIRED", "model is required");
  if (model === "auto") return { auto: true };
  const i = model.indexOf("/");
  if (i < 1 || i === model.length - 1 || !/^[a-z0-9._-]{2,100}$/.test(model.slice(0, i))) throw new CompatError("MODEL_INVALID", 'model must be "auto" or "<providerKey>/<modelId>"');
  return { auto: false, providerKey: model.slice(0, i), modelKey: model.slice(i + 1) };
}

// ---- Anthropic /v1/messages ------------------------------------------------------------------
export function parseAnthropicMessages(raw: unknown): CompatChat {
  const body = obj(raw);
  rejectUnsupported(body, ["tools", "tool_choice", "thinking", "mcp_servers", "container"]);
  if (!Array.isArray(body.messages) || !body.messages.length) throw new CompatError("MESSAGES_REQUIRED", "messages is required");
  if (typeof body.max_tokens !== "number") throw new CompatError("MAX_TOKENS_REQUIRED", "max_tokens is required");
  const messages: CompatChat["messages"] = [];
  if (body.system !== undefined) messages.push({ role: "system", content: blocksToText(body.system, ["text"]) });
  for (const m of body.messages) {
    const row = obj(m);
    if (row.role !== "user" && row.role !== "assistant") throw new CompatError("ROLE_UNSUPPORTED", "role must be user or assistant");
    messages.push({ role: row.role, content: blocksToText(row.content, ["text"]) });
  }
  return { model: String(body.model ?? ""), messages, parameters: commonParameters(body, "max_tokens", "stop_sequences"), stream: body.stream === true };
}

export function anthropicMessage(input: { model: string; text: string; usage?: { inputTokens?: number; outputTokens?: number } | undefined; finishReason?: string | undefined; id?: string | undefined }) {
  return {
    id: input.id && /^[\w-]{1,100}$/.test(input.id) ? input.id : `msg_${randomUUID().replace(/-/g, "")}`,
    type: "message", role: "assistant", model: input.model,
    content: [{ type: "text", text: input.text }],
    stop_reason: anthropicStop(input.finishReason), stop_sequence: null,
    usage: { input_tokens: input.usage?.inputTokens ?? 0, output_tokens: input.usage?.outputTokens ?? 0 },
  };
}
function anthropicStop(reason?: string): string {
  if (!reason) return "end_turn";
  const r = reason.toLowerCase();
  if (r === "max_tokens" || r === "length" || r === "max_output_tokens") return "max_tokens";
  if (r === "stop_sequence") return "stop_sequence";
  return "end_turn";
}
const sse = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

/** Stateful encoder: feed provider events, get Anthropic-format SSE frames. */
export function anthropicStreamEncoder(model: string) {
  const id = `msg_${randomUUID().replace(/-/g, "")}`;
  let started = false;
  const start = () => { started = true; return sse("message_start", { type: "message_start", message: { id, type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } } }) + sse("content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }); };
  return {
    encode(event: ProviderStreamEvent): string {
      if (event.type === "delta") return (started ? "" : start()) + sse("content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: event.text } });
      return (started ? "" : start()) + sse("content_block_stop", { type: "content_block_stop", index: 0 }) + sse("message_delta", { type: "message_delta", delta: { stop_reason: anthropicStop(event.finishReason), stop_sequence: null }, usage: { input_tokens: event.usage?.inputTokens ?? 0, output_tokens: event.usage?.outputTokens ?? 0 } }) + sse("message_stop", { type: "message_stop" });
    },
    error(message: string): string { return sse("error", { type: "error", error: { type: "api_error", message } }); },
  };
}

// ---- OpenAI /v1/responses --------------------------------------------------------------------
export function parseResponses(raw: unknown): CompatChat {
  const body = obj(raw);
  rejectUnsupported(body, ["tools", "tool_choice", "previous_response_id", "conversation", "reasoning", "background", "prompt"]);
  const messages: CompatChat["messages"] = [];
  if (typeof body.instructions === "string" && body.instructions) messages.push({ role: "system", content: body.instructions });
  if (typeof body.input === "string") messages.push({ role: "user", content: body.input });
  else if (Array.isArray(body.input) && body.input.length) {
    for (const item of body.input) {
      const row = obj(item);
      if (row.type !== undefined && row.type !== "message") throw new CompatError("CONTENT_UNSUPPORTED", `Input item type "${String(row.type)}" is not supported`);
      const role = row.role === "developer" ? "system" : row.role;
      if (role !== "user" && role !== "assistant" && role !== "system") throw new CompatError("ROLE_UNSUPPORTED", "unsupported role");
      messages.push({ role, content: blocksToText(row.content, ["input_text", "output_text", "text"]) });
    }
  } else throw new CompatError("INPUT_REQUIRED", "input is required");
  return { model: String(body.model ?? ""), messages, parameters: commonParameters(body, "max_output_tokens"), stream: body.stream === true };
}

export function responsesObject(input: { model: string; text: string; usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number } | undefined; id?: string | undefined }) {
  const id = `resp_${randomUUID().replace(/-/g, "")}`;
  const i = input.usage?.inputTokens ?? 0, o = input.usage?.outputTokens ?? 0;
  return {
    id, object: "response", created_at: Math.floor(Date.now() / 1000), status: "completed", model: input.model,
    output: [{ type: "message", id: `msg_${randomUUID().replace(/-/g, "")}`, status: "completed", role: "assistant", content: [{ type: "output_text", text: input.text, annotations: [] }] }],
    usage: { input_tokens: i, output_tokens: o, total_tokens: input.usage?.totalTokens ?? i + o },
  };
}

export function responsesStreamEncoder(model: string) {
  const id = `resp_${randomUUID().replace(/-/g, "")}`;
  const itemId = `msg_${randomUUID().replace(/-/g, "")}`;
  let started = false; let text = "";
  const base = { id, object: "response", model };
  const start = () => { started = true; return sse("response.created", { type: "response.created", response: { ...base, status: "in_progress", output: [] } }) + sse("response.output_item.added", { type: "response.output_item.added", output_index: 0, item: { type: "message", id: itemId, status: "in_progress", role: "assistant", content: [] } }); };
  return {
    encode(event: ProviderStreamEvent): string {
      if (event.type === "delta") { text += event.text; return (started ? "" : start()) + sse("response.output_text.delta", { type: "response.output_text.delta", item_id: itemId, output_index: 0, content_index: 0, delta: event.text }); }
      const i = event.usage?.inputTokens ?? 0, o = event.usage?.outputTokens ?? 0;
      return (started ? "" : start()) + sse("response.output_text.done", { type: "response.output_text.done", item_id: itemId, output_index: 0, content_index: 0, text }) + sse("response.completed", { type: "response.completed", response: { ...base, status: "completed", output: [{ type: "message", id: itemId, status: "completed", role: "assistant", content: [{ type: "output_text", text, annotations: [] }] }], usage: { input_tokens: i, output_tokens: o, total_tokens: event.usage?.totalTokens ?? i + o } } });
    },
    error(message: string): string { return sse("error", { type: "error", code: "upstream_error", message }); },
  };
}
