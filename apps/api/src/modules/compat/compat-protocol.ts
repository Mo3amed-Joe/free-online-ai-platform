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

const RESPONSES_IGNORED = new Set(["store", "include", "parallel_tool_calls", "reasoning", "prompt_cache_key", "metadata", "user", "service_tier", "safety_identifier", "truncation"]);

function responseParts(content: unknown, where: string): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) throw invalid(`Invalid content in ${where}`);
  return content.map((part) => {
    if (isRecord(part) && (part.type === "input_text" || part.type === "output_text" || part.type === "text") && typeof part.text === "string") return part.text;
    throw unsupported(`Non-text content in ${where}`);
  }).join("");
}

/** OpenAI Responses API (used by Codex). Stateless only: the client resends the whole conversation. */
export function fromResponses(raw: unknown): CompatChat {
  if (!isRecord(raw)) throw invalid("Body must be a JSON object");
  rejectIfPresent(raw, ["previous_response_id", "background", "conversation", "prompt"]);
  if (isRecord(raw.text) && isRecord(raw.text.format) && raw.text.format.type !== undefined && raw.text.format.type !== "text") throw unsupported('Structured output ("text.format")');
  const messages: CompatMessage[] = [];
  if (typeof raw.instructions === "string" && raw.instructions) messages.push({ role: "system", content: raw.instructions });
  const input = raw.input;
  if (typeof input === "string") messages.push({ role: "user", content: input });
  else if (Array.isArray(input) && input.length > 0 && input.length <= 1000) {
    for (const item of input) {
      if (!isRecord(item)) throw invalid("Invalid input item");
      const type = item.type ?? "message";
      if (type === "message") {
        const role = item.role === "developer" ? "system" : item.role;
        if (role !== "system" && role !== "user" && role !== "assistant") throw invalid("Invalid message role");
        messages.push({ role, content: responseParts(item.content, "message") });
      } else if (type === "function_call") {
        if (typeof item.call_id !== "string" || !item.call_id || typeof item.arguments !== "string") throw invalid("Invalid function_call item");
        const call: CompatToolCall = { id: item.call_id, name: checkedName(item.name, "tool"), arguments: item.arguments };
        const last = messages[messages.length - 1];
        if (last && last.role === "assistant" && last.toolCalls) last.toolCalls.push(call);
        else messages.push({ role: "assistant", content: null, toolCalls: [call] });
      } else if (type === "function_call_output") {
        if (typeof item.call_id !== "string" || !item.call_id) throw invalid("Invalid function_call_output item");
        const output = typeof item.output === "string" ? item.output : responseParts(item.output, "function_call_output");
        messages.push({ role: "tool", content: output, toolCallId: item.call_id });
      } else throw unsupported(`Input item "${String(type)}"`);
    }
  } else throw invalid("input must be a string or a non-empty array");
  if (!messages.some((message) => message.role !== "system")) throw invalid("input has no conversation content");
  const tools: CompatTool[] = [];
  if (raw.tools !== undefined && raw.tools !== null) {
    if (!Array.isArray(raw.tools)) throw invalid("tools must be an array");
    checkedTools(raw.tools.length);
    for (const tool of raw.tools) {
      if (!isRecord(tool) || tool.type !== "function") throw unsupported("Non-function tools");
      tools.push({
        name: checkedName(tool.name, "tool"),
        ...(typeof tool.description === "string" ? { description: tool.description } : {}),
        parameters: checkedSchema(tool.parameters),
      });
    }
  }
  let toolChoice: CompatToolChoice | undefined;
  const choice = raw.tool_choice;
  if (choice !== undefined && choice !== null) {
    if (choice === "auto" || choice === "none" || choice === "required") toolChoice = choice;
    else if (isRecord(choice) && choice.type === "function") {
      const name = checkedName(choice.name, "tool");
      if (!tools.some((tool) => tool.name === name)) throw invalid("tool_choice names an unknown tool");
      toolChoice = { name };
    } else throw invalid("Invalid tool_choice");
  }
  for (const key of Object.keys(raw)) {
    if (!["model", "input", "instructions", "tools", "tool_choice", "stream", "max_output_tokens", "temperature", "top_p", "text", "previous_response_id", "background", "conversation", "prompt"].includes(key) && !RESPONSES_IGNORED.has(key)) throw unsupported(`Parameter "${key}"`);
  }
  const parameters: Record<string, number> = {};
  const limit = raw.max_output_tokens;
  if (limit !== undefined && limit !== null) {
    if (typeof limit !== "number" || !Number.isSafeInteger(limit) || limit <= 0) throw invalid("max_output_tokens must be a positive integer");
    parameters.max_tokens = limit;
  }
  numberParameter(raw, "temperature", parameters, 0, 2);
  numberParameter(raw, "top_p", parameters, 0, 1);
  return { requestedModel: String(raw.model), selection: parseModelSelector(raw.model), messages, tools, ...(toolChoice ? { toolChoice } : {}), parameters, stream: raw.stream === true };
}

function responsesOutput(id: string, outcome: CompatOutcome): Array<Record<string, unknown>> {
  const output: Array<Record<string, unknown>> = [];
  if (outcome.text || !outcome.toolCalls.length) {
    output.push({ id: `msg_${id}`, type: "message", status: "completed", role: "assistant", content: [{ type: "output_text", text: outcome.text, annotations: [] }] });
  }
  outcome.toolCalls.forEach((call, index) => output.push({ id: `fc_${id}_${index}`, type: "function_call", status: "completed", call_id: call.id, name: call.name, arguments: call.arguments }));
  return output;
}
const responsesUsage = (outcome: CompatOutcome) => ({ input_tokens: outcome.inputTokens, output_tokens: outcome.outputTokens, total_tokens: outcome.inputTokens + outcome.outputTokens });
const responsesStatus = (outcome: CompatOutcome) => (outcome.finishReason === "length" && !outcome.toolCalls.length ? { status: "incomplete", incomplete_details: { reason: "max_output_tokens" } } : { status: "completed", incomplete_details: null });

export function responsesResponse(id: string, created: number, model: string, outcome: CompatOutcome) {
  return { id, object: "response", created_at: created, model, ...responsesStatus(outcome), error: null, output: responsesOutput(id, outcome), usage: responsesUsage(outcome) };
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

/** Incremental stream encoders: provider events in, wire-format SSE chunks out. */
export interface StreamFinal { finishReason?: string | undefined; usage?: { inputTokens?: number | undefined; outputTokens?: number | undefined } | undefined }
export interface StreamEncoder {
  start(): string[];
  text(delta: string): string[];
  toolDelta(delta: { index: number; id?: string | undefined; name?: string | undefined; arguments?: string | undefined }): string[];
  end(final: StreamFinal): string[];
  error(error: CompatError): string[];
}
const usageFrom = (final: StreamFinal) => ({ inputTokens: final.usage?.inputTokens ?? 0, outputTokens: final.usage?.outputTokens ?? 0 });

export function openAIEncoder(id: string, created: number, model: string): StreamEncoder {
  const base = { id, object: "chat.completion.chunk", created, model };
  const chunk = (delta: unknown, finish: string | null, extra: Record<string, unknown> = {}) => sse(undefined, { ...base, choices: [{ index: 0, delta, finish_reason: finish }], ...extra });
  let sawTool = false;
  return {
    start: () => [chunk({ role: "assistant", content: "" }, null)],
    text: (delta) => [chunk({ content: delta }, null)],
    toolDelta: (d) => {
      sawTool = true;
      const fn = { ...(d.name !== undefined ? { name: d.name } : {}), ...(d.arguments !== undefined ? { arguments: d.arguments } : d.id ? { arguments: "" } : {}) };
      return [chunk({ tool_calls: [{ index: d.index, ...(d.id ? { id: d.id, type: "function" } : {}), function: fn }] }, null)];
    },
    end: (final) => {
      const usage = usageFrom(final);
      const finish = sawTool ? "tool_calls" : final.finishReason === "length" ? "length" : "stop";
      return [chunk({}, finish, { usage: { prompt_tokens: usage.inputTokens, completion_tokens: usage.outputTokens, total_tokens: usage.inputTokens + usage.outputTokens } }), sse(undefined, "[DONE]")];
    },
    error: (error) => [sse(undefined, openAIErrorBody(error)), sse(undefined, "[DONE]")],
  };
}

export function anthropicEncoder(id: string, model: string): StreamEncoder {
  let index = 0;
  let textOpen = false;
  const tools = new Map<number, { id: string; name: string; args: string }>();
  return {
    start: () => [sse("message_start", { type: "message_start", message: { id, type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } } })],
    text: (delta) => {
      const out: string[] = [];
      if (!textOpen) { out.push(sse("content_block_start", { type: "content_block_start", index, content_block: { type: "text", text: "" } })); textOpen = true; }
      out.push(sse("content_block_delta", { type: "content_block_delta", index, delta: { type: "text_delta", text: delta } }));
      return out;
    },
    // Tool arguments are collected and sent as one valid JSON block at the end, so a client never sees broken partial JSON.
    toolDelta: (d) => {
      const tool = tools.get(d.index) ?? { id: "", name: "", args: "" };
      if (d.id) tool.id = d.id;
      if (d.name && !tool.name) tool.name = d.name;
      if (d.arguments) tool.args += d.arguments;
      tools.set(d.index, tool);
      return [];
    },
    end: (final) => {
      const out: string[] = [];
      const usage = usageFrom(final);
      const calls = [...tools.entries()].sort((a, b) => a[0] - b[0]).map(([, tool], position) => ({ ...tool, id: tool.id || `toolu_${id}_${position}` })).filter((tool) => tool.name);
      if (textOpen) { out.push(sse("content_block_stop", { type: "content_block_stop", index })); index += 1; }
      else if (!calls.length) {
        out.push(sse("content_block_start", { type: "content_block_start", index, content_block: { type: "text", text: "" } }));
        out.push(sse("content_block_stop", { type: "content_block_stop", index }));
        index += 1;
      }
      for (const call of calls) {
        out.push(sse("content_block_start", { type: "content_block_start", index, content_block: { type: "tool_use", id: call.id, name: call.name, input: {} } }));
        out.push(sse("content_block_delta", { type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: JSON.stringify(parseArguments(call.args)) } }));
        out.push(sse("content_block_stop", { type: "content_block_stop", index }));
        index += 1;
      }
      const stop = calls.length ? "tool_use" : final.finishReason === "length" || final.finishReason === "max_tokens" ? "max_tokens" : "end_turn";
      out.push(sse("message_delta", { type: "message_delta", delta: { stop_reason: stop, stop_sequence: null }, usage: { input_tokens: usage.inputTokens, output_tokens: usage.outputTokens } }));
      out.push(sse("message_stop", { type: "message_stop" }));
      return out;
    },
    error: (error) => [sse("error", anthropicErrorBody(error))],
  };
}

export function responsesEncoder(id: string, created: number, model: string): StreamEncoder {
  let sequence = 0;
  const event = (type: string, data: Record<string, unknown>) => sse(type, { type, sequence_number: sequence++, ...data });
  const shell = { id, object: "response", created_at: created, model, error: null };
  let outputIndex = 0;
  let message: { index: number; id: string; text: string } | null = null;
  const tools = new Map<number, { index: number; itemId: string; callId: string; name: string; args: string }>();
  const messageItem = (status: string) => ({ id: message!.id, type: "message", status, role: "assistant", content: status === "completed" ? [{ type: "output_text", text: message!.text, annotations: [] }] : [] });
  const openMessage = (): string[] => {
    message = { index: outputIndex++, id: `msg_${id}`, text: "" };
    return [
      event("response.output_item.added", { output_index: message.index, item: messageItem("in_progress") }),
      event("response.content_part.added", { item_id: message.id, output_index: message.index, content_index: 0, part: { type: "output_text", text: "", annotations: [] } }),
    ];
  };
  return {
    start: () => [event("response.created", { response: { ...shell, status: "in_progress", output: [] } }), event("response.in_progress", { response: { ...shell, status: "in_progress", output: [] } })],
    text: (delta) => {
      const out = message ? [] : openMessage();
      message!.text += delta;
      out.push(event("response.output_text.delta", { item_id: message!.id, output_index: message!.index, content_index: 0, delta }));
      return out;
    },
    toolDelta: (d) => {
      const out: string[] = [];
      let tool = tools.get(d.index);
      if (!tool) {
        if (!d.name) return out; // a call is announced only once its name is known
        tool = { index: outputIndex++, itemId: `fc_${id}_${d.index}`, callId: d.id ?? `call_${id}_${d.index}`, name: d.name, args: "" };
        tools.set(d.index, tool);
        out.push(event("response.output_item.added", { output_index: tool.index, item: { id: tool.itemId, type: "function_call", status: "in_progress", call_id: tool.callId, name: tool.name, arguments: "" } }));
      }
      if (d.arguments) {
        tool.args += d.arguments;
        out.push(event("response.function_call_arguments.delta", { item_id: tool.itemId, output_index: tool.index, delta: d.arguments }));
      }
      return out;
    },
    end: (final) => {
      const out: string[] = [];
      const usage = usageFrom(final);
      if (!message && tools.size === 0) out.push(...openMessage());
      const output: Array<{ index: number; item: Record<string, unknown> }> = [];
      if (message) {
        out.push(event("response.output_text.done", { item_id: message.id, output_index: message.index, content_index: 0, text: message.text }));
        out.push(event("response.content_part.done", { item_id: message.id, output_index: message.index, content_index: 0, part: { type: "output_text", text: message.text, annotations: [] } }));
        out.push(event("response.output_item.done", { output_index: message.index, item: messageItem("completed") }));
        output.push({ index: message.index, item: messageItem("completed") });
      }
      for (const tool of tools.values()) {
        const item = { id: tool.itemId, type: "function_call", status: "completed", call_id: tool.callId, name: tool.name, arguments: tool.args };
        out.push(event("response.function_call_arguments.done", { item_id: tool.itemId, output_index: tool.index, arguments: tool.args }));
        out.push(event("response.output_item.done", { output_index: tool.index, item }));
        output.push({ index: tool.index, item });
      }
      const incomplete = final.finishReason === "length" && tools.size === 0;
      const response = {
        ...shell, status: incomplete ? "incomplete" : "completed", incomplete_details: incomplete ? { reason: "max_output_tokens" } : null,
        output: output.sort((a, b) => a.index - b.index).map((entry) => entry.item),
        usage: { input_tokens: usage.inputTokens, output_tokens: usage.outputTokens, total_tokens: usage.inputTokens + usage.outputTokens },
      };
      out.push(event(incomplete ? "response.incomplete" : "response.completed", { response }));
      return out;
    },
    error: (error) => [event("response.failed", { response: { ...shell, status: "failed", output: [], error: { code: error.code, message: error.message } } })],
  };
}

export function openAIErrorBody(error: CompatError) {
  return { error: { message: error.message, type: error.code === "unsupported_feature" ? "invalid_request_error" : error.code, code: error.code } };
}
export function anthropicErrorBody(error: CompatError) {
  const type = error.status === 401 ? "authentication_error" : error.status === 403 ? "permission_error" : error.status === 404 ? "not_found_error" : error.status === 429 ? "rate_limit_error" : error.status >= 500 ? "api_error" : "invalid_request_error";
  return { type: "error", error: { type, message: error.message } };
}
