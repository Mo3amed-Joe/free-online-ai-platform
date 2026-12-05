import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { handleMcp, MCP_TOOLS, MCP_PROTOCOL_VERSION } = require("../dist/apps/api/src/modules/mcp/mcp-server.js");
const scope = { tenantId: "t", projectId: "p" };
const calls = [];
const router = { execute: async (raw) => { calls.push(raw); if (raw.selection.modelKey === "boom") throw new Error("MODEL_BLOCKED_BY_FREE_ONLY_POLICY"); if (raw.selection.modelKey === "leak") throw new Error("upstream said sk-SECRET123 at http://10.0.0.1"); return { providerKey: "gw", modelKey: "m", result: { output: "hello" } }; } };
const rpc = (method, params, id = 1) => ({ jsonrpc: "2.0", id, method, ...(params ? { params } : {}) });

test("initialize, ping and tools/list follow JSON-RPC and advertise one tool", async () => {
  const init = await handleMcp("POST", rpc("initialize", {}), router, scope);
  assert.equal(init.body.result.protocolVersion, MCP_PROTOCOL_VERSION); assert.equal(init.body.id, 1);
  assert.deepEqual(Object.keys(init.body.result.capabilities), ["tools"]);
  assert.deepEqual((await handleMcp("POST", rpc("ping"), router, scope)).body.result, {});
  const list = await handleMcp("POST", rpc("tools/list"), router, scope);
  assert.deepEqual(list.body.result.tools.map((t) => t.name), ["chat"]); assert.equal(MCP_TOOLS[0].inputSchema.additionalProperties, false);
});

test("notifications get 202, GET is 405, batches and malformed requests are rejected", async () => {
  assert.equal((await handleMcp("POST", { jsonrpc: "2.0", method: "notifications/initialized" }, router, scope)).status, 202);
  assert.equal((await handleMcp("GET", undefined, router, scope)).status, 405);
  for (const bad of [[rpc("ping")], "x", null, { id: 1, method: "ping" }, { jsonrpc: "2.0", id: {}, method: "ping" }, { jsonrpc: "2.0", id: 1 }])
    assert.equal((await handleMcp("POST", bad, router, scope)).body.error.code, -32600);
  assert.equal((await handleMcp("POST", rpc("nope"), router, scope)).body.error.code, -32601);
});

test("chat routes through the router with free-only auto selection by default and bounded fallback", async () => {
  calls.length = 0;
  const r = await handleMcp("POST", rpc("tools/call", { name: "chat", arguments: { prompt: "hi", max_tokens: 50 } }, "abc"), router, scope);
  assert.deepEqual(r.body.result, { content: [{ type: "text", text: "hello" }], isError: false }); assert.equal(r.body.id, "abc");
  assert.deepEqual(calls[0].selection, {}); assert.equal(calls[0].maxFallbacks, 1); assert.deepEqual(calls[0].parameters, { max_tokens: 50 });
  await handleMcp("POST", rpc("tools/call", { name: "chat", arguments: { prompt: "hi", model: "gw/m" } }), router, scope);
  assert.deepEqual(calls[1].selection, { providerKey: "gw", modelKey: "m" }); assert.equal(calls[1].maxFallbacks, 0);
});

test("invalid tool names and arguments are protocol errors; failures are in-band, safe, and leak nothing", async () => {
  assert.equal((await handleMcp("POST", rpc("tools/call", { name: "shell", arguments: {} }), router, scope)).body.error.code, -32602);
  for (const args of [{}, { prompt: "" }, { prompt: "x", extra: 1 }, { prompt: "x", max_tokens: 0 }, { prompt: "x", temperature: 9 }])
    assert.equal((await handleMcp("POST", rpc("tools/call", { name: "chat", arguments: args }), router, scope)).body.error.code, -32602);
  const blocked = await handleMcp("POST", rpc("tools/call", { name: "chat", arguments: { prompt: "x", model: "gw/boom" } }), router, scope);
  assert.equal(blocked.body.result.isError, true); assert.equal(blocked.body.result.content[0].text, "MODEL_BLOCKED_BY_FREE_ONLY_POLICY");
  const leak = JSON.stringify((await handleMcp("POST", rpc("tools/call", { name: "chat", arguments: { prompt: "x", model: "gw/leak" } }), router, scope)).body);
  assert.ok(!/SECRET|10\.0\.0\.1/.test(leak), leak);
  const bad = await handleMcp("POST", rpc("tools/call", { name: "chat", arguments: { prompt: "x", model: "not a model" } }), router, scope);
  assert.equal(bad.body.result.isError, true);
});

test("the route requires execution.submit and project access", () => {
  const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
  const i = main.indexOf("const mcpMatch"); const block = main.slice(i, i + 700);
  assert.match(block, /assertPermission\(actor\.tenantId, actor\.userId, "execution\.submit"\)/); assert.match(block, /requireWorkflowProjectAccess/);
});
