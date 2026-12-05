import { SafeHttpClient } from "../providers/safe-http";

/**
 * Minimal MCP client over Streamable HTTP, JSON responses only (no SSE replies, no sessions).
 * All traffic uses the SSRF-guarded transport. A tool can only be called when it is on the caller's explicit allow-list;
 * arguments are checked against the tool's own input schema before anything is sent; results are size-bounded and
 * reduced to plain text. This is a library: server registration, storage and an HTTP API for it are not built yet.
 */
export const MCP_CLIENT_PROTOCOL = "2025-03-26";
const MAX_TOOLS = 200;
const MAX_RESULT_CHARS = 100_000;
const MAX_ARGUMENT_CHARS = 100_000;

export interface McpTool { name: string; description: string; inputSchema: { type: "object"; properties: Record<string, unknown>; required: string[]; additionalProperties: boolean } }
export interface McpCallResult { text: string; isError: boolean; truncated: boolean }

export class McpClient {
  private id = 0;
  constructor(
    private readonly endpoint: URL,
    private readonly options: { headers?: Record<string, string>; http?: SafeHttpClient; allowedTools?: ReadonlySet<string>; signal?: AbortSignal } = {},
  ) {
    if (endpoint.protocol !== "https:" && endpoint.protocol !== "http:") throw new Error("MCP_ENDPOINT_INVALID");
  }

  private get http() { return this.options.http ?? new SafeHttpClient(); }

  private async rpc(method: string, params?: unknown): Promise<unknown> {
    const { payload } = await this.http.json("POST", this.endpoint, { accept: "application/json", ...(this.options.headers ?? {}) }, { jsonrpc: "2.0", id: ++this.id, method, ...(params !== undefined ? { params } : {}) }, this.options.signal);
    if (payload.jsonrpc !== "2.0") throw new Error("MCP_RESPONSE_INVALID");
    if (payload.error !== undefined) throw new Error("MCP_SERVER_ERROR");
    return payload.result;
  }

  async initialize(): Promise<{ protocolVersion: string; serverName: string }> {
    const result = this.object(await this.rpc("initialize", { protocolVersion: MCP_CLIENT_PROTOCOL, capabilities: {}, clientInfo: { name: "free-online-ai-platform", version: "0.1.0" } }));
    const info = this.object(result.serverInfo ?? {});
    if (typeof result.protocolVersion !== "string") throw new Error("MCP_RESPONSE_INVALID");
    // Best effort: a stateless server may answer the notification with an empty 202, which the JSON transport reports as invalid.
    await this.rpc("notifications/initialized").catch(() => undefined);
    return { protocolVersion: result.protocolVersion, serverName: typeof info.name === "string" ? info.name.slice(0, 100) : "unknown" };
  }

  async listTools(): Promise<McpTool[]> {
    const result = this.object(await this.rpc("tools/list"));
    if (!Array.isArray(result.tools)) throw new Error("MCP_RESPONSE_INVALID");
    return result.tools.slice(0, MAX_TOOLS).map((raw) => {
      const tool = this.object(raw);
      if (typeof tool.name !== "string" || !/^[A-Za-z0-9_.-]{1,64}$/.test(tool.name)) throw new Error("MCP_RESPONSE_INVALID");
      const schema = this.object(tool.inputSchema ?? { type: "object" });
      const properties = this.object(schema.properties ?? {});
      const required = Array.isArray(schema.required) ? schema.required.filter((x): x is string => typeof x === "string") : [];
      return { name: tool.name, description: typeof tool.description === "string" ? tool.description.slice(0, 500) : "", inputSchema: { type: "object" as const, properties, required, additionalProperties: schema.additionalProperties !== false } };
    });
  }

  async callTool(tool: McpTool, args: Record<string, unknown>): Promise<McpCallResult> {
    if (!this.options.allowedTools?.has(tool.name)) throw new Error("MCP_TOOL_NOT_PERMITTED");
    this.validateArguments(tool, args);
    const result = this.object(await this.rpc("tools/call", { name: tool.name, arguments: args }));
    if (!Array.isArray(result.content)) throw new Error("MCP_RESPONSE_INVALID");
    let text = result.content.map((part) => { const p = this.object(part); return p.type === "text" && typeof p.text === "string" ? p.text : `[${typeof p.type === "string" ? p.type.slice(0, 20) : "unknown"} content omitted]`; }).join("\n");
    const truncated = text.length > MAX_RESULT_CHARS;
    if (truncated) text = text.slice(0, MAX_RESULT_CHARS);
    return { text, isError: result.isError === true, truncated };
  }

  private validateArguments(tool: McpTool, args: Record<string, unknown>): void {
    if (typeof args !== "object" || args === null || Array.isArray(args)) throw new Error("MCP_ARGUMENTS_INVALID");
    if (JSON.stringify(args).length > MAX_ARGUMENT_CHARS) throw new Error("MCP_ARGUMENTS_INVALID");
    for (const key of tool.inputSchema.required) if (!(key in args)) throw new Error("MCP_ARGUMENTS_INVALID");
    for (const [key, value] of Object.entries(args)) {
      const declared = tool.inputSchema.properties[key];
      if (declared === undefined) { if (!tool.inputSchema.additionalProperties) throw new Error("MCP_ARGUMENTS_INVALID"); continue; }
      const type = typeof declared === "object" && declared !== null ? (declared as { type?: unknown }).type : undefined;
      const actual = Array.isArray(value) ? "array" : value === null ? "null" : Number.isInteger(value) ? "integer" : typeof value;
      const ok = type === undefined || type === actual || (type === "number" && (actual === "integer" || actual === "number"));
      if (!ok) throw new Error("MCP_ARGUMENTS_INVALID");
    }
  }

  private object(value: unknown): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("MCP_RESPONSE_INVALID");
    return value as Record<string, unknown>;
  }
}
