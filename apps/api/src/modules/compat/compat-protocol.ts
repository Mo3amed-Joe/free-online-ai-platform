/**
 * Translation between the OpenAI / Anthropic chat wire formats and the platform's own
 * request model. Text chat and function/tool calling are supported; anything else is
 * rejected explicitly instead of being dropped silently.
 */
export class CompatError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}

export interface CompatToolCall { id: string; name: string; arguments: string }
export interface CompatTool { name: string; description?: string; parameters: Record<string, unknown> }
export type CompatToolChoice = "auto" | "none" | "required" | { name: string };
export interface CompatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  toolCalls?: CompatToolCall[];
  toolCallId?: string;
}

export interface CompatChat {
  requestedModel: string;
  selection: Record<string, unknown>;
  messages: CompatMessage[];
  tools: CompatTool[];
  toolChoice?: CompatToolChoice;
  parameters: Record<string, number>;
  stream: boolean;
}

export interface CompatOutcome {
  text: string;
  toolCalls: CompatToolCall[];
  finishReason: string | undefined;
  inputTokens: number;
  outputTokens: number;
  providerKey: string;
  modelKey: string;
}

const NAME_PATTERN = /^[a-zA-Z0-9_.-]{1,64}$/;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const unsupported = (what: string) => new CompatError(400, "unsupported_feature", `${what} is not supported by this gateway yet`);
const invalid = (message: string) => new CompatError(400, "invalid_request_error", message);

/** "auto" (or any name without a slash) lets the router choose; "provider/model" pins one model. */
export function parseModelSelector(model: unknown): Record<string, unknown> {
  if (typeof model !== "string" || model.length === 0 || model.length > 200) throw invalid("model is required");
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
  throw invalid(`Invalid content in ${where}`);
}

function numberParameter(body: Record<string, unknown>, from: string, out: Record<string, number>, min: number, max: number) {
  const value = body[from];
  if (value === undefined || value === null) return;
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw invalid(`${from} is out of range`);
  out[from] = value;
}

function rejectIfPresent(body: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = body[key];
    if (value === undefined || value === null) continue;
    if (Array.isArray(value) && value.length === 0) continue;
    throw unsupported(`Parameter "${key}"`);
  }
}

function checkedName(value: unknown, where: string): string {
  if (typeof value !== "string" || !NAME_PATTERN.test(value)) throw invalid(`Invalid ${where} name`);
  return value;
}
function checkedSchema(value: unknown): Record<string, unknown> {
  if (value === undefined) return { type: "object", properties: {} };
  if (!isRecord(value)) throw invalid("Tool parameters must be a JSON Schema object");
  return value;
}
function checkedTools(count: number) {
  if (count > 128) throw invalid("At most 128 tools are allowed");
}

export function fromOpenAI(raw: unknown): CompatChat {
  if (!isRecord(raw)) throw invalid("Body must be a JSON object");
  rejectIfPresent(raw, ["functions", "function_call", "response_format", "n", "audio", "modalities"]);
  if (!Array.isArray(raw.messages) || raw.messages.length === 0 || raw.messages.length > 500) throw invalid("messages must be a non-empty array");
  const messages: CompatMessage[] = raw.messages.map((entry) => {
    if (!isRecord(entry)) throw invalid("Invalid message");
    const role = entry.role === "developer" ? "system" : entry.role;
    if (role === "function") throw unsupported("Legacy function messages");
    if (role === "tool") {
      if (typeof entry.tool_call_id !== "string" || !entry.tool_call_id) throw invalid("tool messages require tool_call_id");
      return { role: "tool", content: textOf(entry.content, "tool message"), toolCallId: entry.tool_call_id };
    }
    if (role !== "system" && role !== "user" && role !== "assistant") throw invalid("Invalid message role");
    if (role === "assistant" && Array.isArray(entry.tool_calls) && entry.tool_calls.length > 0) {
      const toolCalls = entry.tool_calls.map((call): CompatToolCall => {
        if (!isRecord(call) || call.type !== "function" || !isRecord(call.function) || typeof call.id !== "string" || !call.id) throw invalid("Invalid tool call");
        if (typeof call.function.arguments !== "string") throw invalid("Tool call arguments must be a JSON string");
        return { id: call.id, name: checkedName(call.function.name, "tool"), arguments: call.function.arguments };
      });
      return { role, content: entry.content === null || entry.content === undefined ? null : textOf(entry.content, "message"), toolCalls };
    }
    if (entry.tool_calls !== undefined && !(Array.isArray(entry.tool_calls) && entry.tool_calls.length === 0)) throw invalid("Invalid tool_calls");
    return { role, content: textOf(entry.content, "message") };
  });
  const tools: CompatTool[] = [];
  if (raw.tools !== undefined && raw.tools !== null) {
    if (!Array.isArray(raw.tools)) throw invalid("tools must be an array");
    checkedTools(raw.tools.length);
    for (const tool of raw.tools) {
      if (!isRecord(tool) || tool.type !== "function" || !isRecord(tool.function)) throw unsupported("Non-function tools");
      tools.push({
        name: checkedName(tool.function.name, "tool"),
        ...(typeof tool.function.description === "string" ? { description: tool.function.description } : {}),
        parameters: checkedSchema(tool.function.parameters),
      });
    }
  }
  let toolChoice: CompatToolChoice | undefined;
  const choice = raw.tool_choice;
  if (choice !== undefined && choice !== null) {
    if (choice === "auto" || choice === "none" || choice === "required") toolChoice = choice;
    else if (isRecord(choice) && choice.type === "function" && isRecord(choice.function)) {
      const name = checkedName(choice.function.name, "tool");
      if (!tools.some((tool) => tool.name === name)) throw invalid("tool_choice names an unknown tool");
      toolChoice = { name };
    } else throw invalid("Invalid tool_choice");
  }
  const parameters: Record<string, number> = {};
  const limit = raw.max_completion_tokens ?? raw.max_tokens;
  if (limit !== undefined && limit !== null) {
    if (typeof limit !== "number" || !Number.isSafeInteger(limit) || limit <= 0) throw invalid("max_tokens must be a positive integer");
    parameters.max_tokens = limit;
  }
  numberParameter(raw, "temperature", parameters, 0, 2);
  numberParameter(raw, "top_p", parameters, 0, 1);
  return { requestedModel: String(raw.model), selection: parseModelSelector(raw.model), messages, tools, ...(toolChoice ? { toolChoice } : {}), parameters, stream: raw.stream === true };
}

export function fromAnthropic(raw: unknown): CompatChat {
  if (!isRecord(raw)) throw invalid("Body must be a JSON object");
  rejectIfPresent(raw, ["thinking", "mcp_servers", "container"]);
  if (!Array.isArray(raw.messages) || raw.messages.length === 0 || raw.messages.length > 500) throw invalid("messages must be a non-empty array");
  const maxTokens = raw.max_tokens;
  if (typeof maxTokens !== "number" || !Number.isSafeInteger(maxTokens) || maxTokens <= 0) throw invalid("max_tokens is required and must be a positive integer");
  const messages: CompatMessage[] = [];
  if (raw.system !== undefined && raw.system !== null) {
    const system = textOf(raw.system, "system");
    if (system) messages.push({ role: "system", content: system });
  }
  for (const entry of raw.messages) {
    if (!isRecord(entry) || (entry.role !== "user" && entry.role !== "assistant")) throw invalid("Invalid message role");
    if (typeof entry.content === "string") { messages.push({ role: entry.role, content: entry.content }); continue; }
    if (!Array.isArray(entry.content)) throw invalid("Invalid content in message");
    const texts: string[] = [];
    const toolCalls: CompatToolCall[] = [];
    const results: CompatMessage[] = [];
    for (const block of entry.content) {
      if (!isRecord(block)) throw invalid("Invalid content block");
      if (block.type === "text" && typeof block.text === "string") texts.push(block.text);
      else if (block.type === "tool_use" && entry.role === "assistant") {
        if (typeof block.id !== "string" || !block.id) throw invalid("tool_use requires an id");
        toolCalls.push({ id: block.id, name: checkedName(block.name, "tool"), arguments: JSON.stringify(block.input ?? {}) });
      } else if (block.type === "tool_result" && entry.role === "user") {
        if (typeof block.tool_use_id !== "string" || !block.tool_use_id) throw invalid("tool_result requires tool_use_id");
        const body = block.content === undefined ? "" : textOf(block.content, "tool_result");
        results.push({ role: "tool", content: block.is_error === true ? `Error: ${body}` : body, toolCallId: block.tool_use_id });
      } else throw unsupported(`Content block "${String(block.type)}"`);
    }
    messages.push(...results); // tool results must come before any remaining user text
    const text = texts.join("");
    if (entry.role === "assistant" && toolCalls.length) messages.push({ role: "assistant", content: text || null, toolCalls });
    else if (text || !results.length) messages.push({ role: entry.role, content: text });
  }
  const tools: CompatTool[] = [];
  if (raw.tools !== undefined && raw.tools !== null) {
    if (!Array.isArray(raw.tools)) throw invalid("tools must be an array");
    checkedTools(raw.tools.length);
    for (const tool of raw.tools) {
      if (!isRecord(tool) || (tool.type !== undefined && tool.type !== "custom")) throw unsupported("Built-in Anthropic tools");
      tools.push({
        name: checkedName(tool.name, "tool"),
        ...(typeof tool.description === "string" ? { description: tool.description } : {}),
        parameters: checkedSchema(tool.input_schema),
      });
    }
  }
  let toolChoice: CompatToolChoice | undefined;
  const choice = raw.tool_choice;
  if (choice !== undefined && choice !== null) {
    if (!isRecord(choice)) throw invalid("Invalid tool_choice");
    if (choice.type === "auto") toolChoice = "auto";
    else if (choice.type === "any") toolChoice = "required";
    else if (choice.type === "none") toolChoice = "none";
    else if (choice.type === "tool") {
      const name = checkedName(choice.name, "tool");
      if (!tools.some((tool) => tool.name === name)) throw invalid("tool_choice names an unknown tool");
      toolChoice = { name };
    } else throw invalid("Invalid tool_choice");
  }
  const parameters: Record<string, number> = { max_tokens: maxTokens };
  numberParameter(raw, "temperature", parameters, 0, 1);
  numberParameter(raw, "top_p", parameters, 0, 1);
  return { requestedModel: String(raw.model), selection: parseModelSelector(raw.model), messages, tools, ...(toolChoice ? { toolChoice } : {}), parameters, stream: raw.stream === true };
}

export function outcomeText(output: unknown): string {
  if (typeof output === "string") return output;
  if (output === null || output === undefined) return "";
  return JSON.stringify(output);
}

const openAIFinish = (outcome: CompatOutcome) => (outcome.toolCalls.length ? "tool_calls" : outcome.finishReason === "length" ? "length" : "stop");
const anthropicStop = (outcome: CompatOutcome) => (outcome.toolCalls.length ? "tool_use" : outcome.finishReason === "length" || outcome.finishReason === "max_tokens" ? "max_tokens" : "end_turn");
const sse = (event: string | undefined, data: unknown) => `${event ? `event: ${event}\n` : ""}data: ${typeof data === "string" ? data : JSON.stringify(data)}\n\n`;
const usageOf = (outcome: CompatOutcome) => ({ prompt_tokens: outcome.inputTokens, completion_tokens: outcome.outputTokens, total_tokens: outcome.inputTokens + outcome.outputTokens });
function parseArguments(text: string): unknown {
  try { const value: unknown = JSON.parse(text); return isRecord(value) ? value : {}; } catch { return {}; }
}

export function openAIResponse(id: string, created: number, model: string, outcome: CompatOutcome) {
  return {
    id, object: "chat.completion", created, model,
    choices: [{
      index: 0,
      message: {
        role: "assistant",
        content: outcome.text || (outcome.toolCalls.length ? null : ""),
        ...(outcome.toolCalls.length ? { tool_calls: outcome.toolCalls.map((call) => ({ id: call.id, type: "function", function: { name: call.name, arguments: call.arguments } })) } : {}),
      },
      finish_reason: openAIFinish(outcome),
    }],
    usage: usageOf(outcome),
  };
}

/** The platform completes the call first; the stream replays the finished answer in the expected event shape. */
export function openAIStream(id: string, created: number, model: string, outcome: CompatOutcome): string[] {
  const base = { id, object: "chat.completion.chunk", created, model };
  const chunk = (delta: unknown, finish: string | null, extra: Record<string, unknown> = {}) => sse(undefined, { ...base, choices: [{ index: 0, delta, finish_reason: finish }], ...extra });
  return [
    chunk({ role: "assistant", content: "" }, null),
    ...(outcome.text ? [chunk({ content: outcome.text }, null)] : []),
    ...outcome.toolCalls.map((call, index) => chunk({ tool_calls: [{ index, id: call.id, type: "function", function: { name: call.name, arguments: call.arguments } }] }, null)),
    chunk({}, openAIFinish(outcome), { usage: usageOf(outcome) }),
    sse(undefined, "[DONE]"),
  ];
}

export function anthropicResponse(id: string, model: string, outcome: CompatOutcome) {
  const content: unknown[] = [];
  if (outcome.text || !outcome.toolCalls.length) content.push({ type: "text", text: outcome.text });
  for (const call of outcome.toolCalls) content.push({ type: "tool_use", id: call.id, name: call.name, input: parseArguments(call.arguments) });
  return {
    id, type: "message", role: "assistant", model, content,
    stop_reason: anthropicStop(outcome), stop_sequence: null,
    usage: { input_tokens: outcome.inputTokens, output_tokens: outcome.outputTokens },
  };
}

export function anthropicStream(id: string, model: string, outcome: CompatOutcome): string[] {
  const events = [
    sse("message_start", { type: "message_start", message: { id, type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: outcome.inputTokens, output_tokens: 0 } } }),
  ];
  let index = 0;
  if (outcome.text || !outcome.toolCalls.length) {
    events.push(sse("content_block_start", { type: "content_block_start", index, content_block: { type: "text", text: "" } }));
    if (outcome.text) events.push(sse("content_block_delta", { type: "content_block_delta", index, delta: { type: "text_delta", text: outcome.text } }));
    events.push(sse("content_block_stop", { type: "content_block_stop", index }));
    index += 1;
  }
  for (const call of outcome.toolCalls) {
    events.push(sse("content_block_start", { type: "content_block_start", index, content_block: { type: "tool_use", id: call.id, name: call.name, input: {} } }));
    events.push(sse("content_block_delta", { type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: JSON.stringify(parseArguments(call.arguments)) } }));
    events.push(sse("content_block_stop", { type: "content_block_stop", index }));
    index += 1;
  }
  events.push(sse("message_delta", { type: "message_delta", delta: { stop_reason: anthropicStop(outcome), stop_sequence: null }, usage: { output_tokens: outcome.outputTokens } }));
  events.push(sse("message_stop", { type: "message_stop" }));
  return events;
}

export function openAIErrorBody(error: CompatError) {
  return { error: { message: error.message, type: error.code === "unsupported_feature" ? "invalid_request_error" : error.code, code: error.code } };
}
export function anthropicErrorBody(error: CompatError) {
  const type = error.status === 401 ? "authentication_error" : error.status === 403 ? "permission_error" : error.status === 404 ? "not_found_error" : error.status === 429 ? "rate_limit_error" : error.status >= 500 ? "api_error" : "invalid_request_error";
  return { type: "error", error: { type, message: error.message } };
}
