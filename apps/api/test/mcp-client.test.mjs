import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { McpClient } = require("../dist/apps/api/src/modules/mcp/mcp-client.js");
const { SafeHttpClient } = require("../dist/apps/api/src/modules/providers/safe-http.js");
const PUBLIC = async () => ["93.184.216.34"]; const KEY = "mcp-secret-token-123";

function server(handlers) {
  const calls = [];
  const fetcher = async (url, init) => {
    const body = JSON.parse(init.body); calls.push({ url: String(url), headers: init.headers, body });
    const r = handlers[body.method]?.(body) ?? { error: { code: -32601, message: "nope" } };
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: body.id, ...r }), { status: 200, headers: { "content-type": "application/json" } });
  };
  return { calls, http: new SafeHttpClient({ fetcher, resolveHost: PUBLIC }) };
}
const tools = { "tools/list": () => ({ result: { tools: [{ name: "add", description: "adds", inputSchema: { type: "object", properties: { a: { type: "number" }, b: { type: "number" } }, required: ["a", "b"], additionalProperties: false } }, { name: "danger", inputSchema: { type: "object" } }] } }) };

test("initialize and list tools; credentials only in the header", async () => {
  const s = server({ initialize: () => ({ result: { protocolVersion: "2025-03-26", serverInfo: { name: "demo" } } }), ...tools });
  const c = new McpClient(new URL("https://mcp.example.com/mcp"), { http: s.http, headers: { authorization: `Bearer ${KEY}` } });
  assert.deepEqual(await c.initialize(), { protocolVersion: "2025-03-26", serverName: "demo" });
  const list = await c.listTools();
  assert.deepEqual(list.map((t) => t.name), ["add", "danger"]); assert.equal(list[0].inputSchema.additionalProperties, false);
  assert.ok(s.calls.every((x) => x.headers.authorization === `Bearer ${KEY}` && !x.url.includes(KEY) && !JSON.stringify(x.body).includes(KEY)));
});

test("a tool that is not on the allow-list is refused without any request", async () => {
  const s = server({ ...tools }); const c = new McpClient(new URL("https://mcp.example.com/mcp"), { http: s.http, allowedTools: new Set(["add"]) });
  const [add, danger] = await c.listTools(); const before = s.calls.length;
  await assert.rejects(c.callTool(danger, {}), /MCP_TOOL_NOT_PERMITTED/); assert.equal(s.calls.length, before);
  await assert.rejects(new McpClient(new URL("https://mcp.example.com/mcp"), { http: s.http }).callTool(add, { a: 1, b: 2 }), /MCP_TOOL_NOT_PERMITTED/, "empty allow-list permits nothing");
});

test("arguments are validated against the tool schema before sending; results are text-only and bounded", async () => {
  const big = "x".repeat(150_000);
  const s = server({ ...tools, "tools/call": (b) => ({ result: { content: [{ type: "text", text: b.params.arguments.a === 9 ? big : `sum=${b.params.arguments.a + b.params.arguments.b}` }, { type: "image", data: "AAAA" }], isError: false } }) });
  const c = new McpClient(new URL("https://mcp.example.com/mcp"), { http: s.http, allowedTools: new Set(["add"]) });
  const [add] = await c.listTools(); const n = s.calls.length;
  for (const bad of [{ a: 1 }, { a: "1", b: 2 }, { a: 1, b: 2, c: 3 }, null, []]) await assert.rejects(c.callTool(add, bad), /MCP_ARGUMENTS_INVALID/);
  assert.equal(s.calls.length, n, "nothing sent for invalid arguments");
  const ok = await c.callTool(add, { a: 1, b: 2 }); assert.equal(ok.text, "sum=3\n[image content omitted]"); assert.equal(ok.truncated, false);
  const cut = await c.callTool(add, { a: 9, b: 0 }); assert.equal(cut.truncated, true); assert.equal(cut.text.length, 100_000);
});

test("server errors and malformed responses surface as safe codes; private destinations are refused", async () => {
  const s = server({ "tools/list": () => ({ result: { tools: [{ name: "bad name!" }] } }), "tools/call": () => ({ error: { code: -1, message: `internal ${KEY}` } }) });
  const c = new McpClient(new URL("https://mcp.example.com/mcp"), { http: s.http, allowedTools: new Set(["t"]) });
  await assert.rejects(c.listTools(), /MCP_RESPONSE_INVALID/);
  await assert.rejects(c.callTool({ name: "t", description: "", inputSchema: { type: "object", properties: {}, required: [], additionalProperties: true } }, {}), (e) => e.message === "MCP_SERVER_ERROR" && !e.message.includes(KEY));
  const priv = new McpClient(new URL("https://internal.example.com/mcp"), { http: new SafeHttpClient({ fetcher: async () => { throw new Error("must not be called"); }, resolveHost: async () => ["10.0.0.5"] }) });
  await assert.rejects(priv.initialize(), /PROVIDER_DESTINATION_NOT_ALLOWED/);
  assert.throws(() => new McpClient(new URL("file:///etc/passwd")), /MCP_ENDPOINT_INVALID/);
});
