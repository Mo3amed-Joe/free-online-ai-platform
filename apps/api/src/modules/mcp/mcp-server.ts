import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { CompatRouter } from "../providers/compat-handler";
import { compatFailure } from "../providers/compat-handler";
import { parseCompatModel } from "../providers/compat-protocols";
import type { ProviderRequestScope } from "../providers/provider.types";

/** Minimal MCP server (Streamable HTTP, single JSON responses, no sessions, no server-initiated messages).
 *  It exposes one tool, `chat`, which goes through the same free-only router as every other client. */
export const MCP_PROTOCOL_VERSION = "2025-03-26";
const SERVER_INFO = { name: "free-online-ai-platform", version: "0.1.0" } as const;

const ChatArgs = z.object({
  prompt: z.string().min(1).max(100_000),
  model: z.string().max(200).optional(),
  max_tokens: z.number().int().min(1).max(32_000).optional(),
  temperature: z.number().min(0).max(2).optional(),
}).strict();

export const MCP_TOOLS = [{
  name: "chat",
  description: "Send a prompt to a model chosen by the platform under its free-only policy. Never routes to a paid model.",
  inputSchema: {
    type: "object", additionalProperties: false, required: ["prompt"],
    properties: {
      prompt: { type: "string", description: "The user message." },
      model: { type: "string", description: 'Optional. "auto" (default) or "<providerKey>/<modelId>".' },
      max_tokens: { type: "integer", minimum: 1, maximum: 32000 },
      temperature: { type: "number", minimum: 0, maximum: 2 },
    },
  },
}] as const;

export type McpOutcome = { status: 200; body: unknown } | { status: 202 } | { status: 405 };

const rpcError = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
const rpcResult = (id: unknown, result: unknown) => ({ jsonrpc: "2.0", id, result });

export async function handleMcp(method: string, raw: unknown, router: Pick<CompatRouter, "execute">, scope: ProviderRequestScope, signal?: AbortSignal): Promise<McpOutcome> {
  if (method !== "POST") return { status: 405 };
  if (Array.isArray(raw)) return { status: 200, body: rpcError(null, -32600, "Batch requests are not supported") };
  if (typeof raw !== "object" || raw === null || (raw as { jsonrpc?: unknown }).jsonrpc !== "2.0" || typeof (raw as { method?: unknown }).method !== "string")
    return { status: 200, body: rpcError(null, -32600, "Invalid request") };
  const msg = raw as { id?: unknown; method: string; params?: unknown };
  const isNotification = msg.id === undefined;
  if (isNotification) return { status: 202 };
  if (typeof msg.id !== "string" && typeof msg.id !== "number") return { status: 200, body: rpcError(null, -32600, "Invalid request id") };

  switch (msg.method) {
    case "initialize": return { status: 200, body: rpcResult(msg.id, { protocolVersion: MCP_PROTOCOL_VERSION, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: "Free-first model access. Only free-eligible models are used." }) };
    case "ping": return { status: 200, body: rpcResult(msg.id, {}) };
    case "tools/list": return { status: 200, body: rpcResult(msg.id, { tools: MCP_TOOLS }) };
    case "tools/call": {
      const params = (typeof msg.params === "object" && msg.params !== null ? msg.params : {}) as { name?: unknown; arguments?: unknown };
      if (params.name !== "chat") return { status: 200, body: rpcError(msg.id, -32602, "Unknown tool") };
      const args = ChatArgs.safeParse(params.arguments);
      if (!args.success) return { status: 200, body: rpcError(msg.id, -32602, "Invalid tool arguments") };
      try {
        const target = parseCompatModel(args.data.model ?? "auto");
        const parameters: Record<string, unknown> = {};
        if (args.data.max_tokens !== undefined) parameters.max_tokens = args.data.max_tokens;
        if (args.data.temperature !== undefined) parameters.temperature = args.data.temperature;
        const result = await router.execute({
          selection: target.auto ? {} : { providerKey: target.providerKey, modelKey: target.modelKey },
          operation: "CHAT", messages: [{ role: "user", content: args.data.prompt }], parameters, requestId: randomUUID(), maxFallbacks: target.auto ? 1 : 0,
        }, scope, signal);
        const output = result.result.output;
        return { status: 200, body: rpcResult(msg.id, { content: [{ type: "text", text: typeof output === "string" ? output : JSON.stringify(output ?? "") }], isError: false }) };
      } catch (error) {
        // Tool failures are reported in-band with a safe code; upstream detail never leaves the server.
        return { status: 200, body: rpcResult(msg.id, { content: [{ type: "text", text: compatFailure(error).code }], isError: true }) };
      }
    }
    default: return { status: 200, body: rpcError(msg.id, -32601, "Method not found") };
  }
}
