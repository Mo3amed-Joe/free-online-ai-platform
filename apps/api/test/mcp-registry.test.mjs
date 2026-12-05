import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const m = require("../dist/apps/api/src/modules/mcp/mcp-registry.service.js");
const { SafeHttpClient } = require("../dist/apps/api/src/modules/providers/safe-http.js");
const T = "11111111-1111-4111-8111-111111111111", P = "22222222-2222-4222-8222-222222222222", U = "33333333-3333-4333-8333-333333333333";
const OTHER_T = "55555555-5555-4555-8555-555555555555";
const actor = { tenantId: T, userId: U };
const PUBLIC = async () => ["93.184.216.34"];

function setup() {
  const store = new m.InMemoryMcpServerStore(); store.projects.add(`${T}/${P}`); store.projects.add(`${OTHER_T}/${P}`);
  const calls = [], events = [];
  const fetcher = async (url, init) => {
    const body = JSON.parse(init.body); calls.push({ url: String(url), headers: init.headers, method: body.method, params: body.params });
    const results = {
      initialize: { protocolVersion: "2025-03-26", serverInfo: { name: "demo" } },
      "tools/list": { tools: [{ name: "add", inputSchema: { type: "object", properties: { a: { type: "number" } }, required: ["a"], additionalProperties: false } }, { name: "wipe", inputSchema: { type: "object" } }] },
      "tools/call": { content: [{ type: "text", text: "ok" }] },
    };
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: results[body.method] ?? {} }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const svc = new m.McpRegistryService(store, () => new SafeHttpClient({ fetcher, resolveHost: PUBLIC }), { record: async (e) => { events.push(e); } });
  return { store, svc, calls, events };
}
const create = (svc, extra = {}) => svc.create(actor, P, { name: "demo", endpoint: "https://mcp.example.com/mcp", ...extra });

test("endpoints must be https without credentials; unknown fields and bad tool names are rejected", async () => {
  const { svc } = setup();
  for (const endpoint of ["http://mcp.example.com", "https://u:p@mcp.example.com", "ftp://x", "not a url", "https://x.example.com/#f"]) await assert.rejects(svc.create(actor, P, { name: "x", endpoint }));
  await assert.rejects(create(svc, { allowedTools: ["bad name!"] }));
  await assert.rejects(create(svc, { apiKey: "secret" }), "no credential field exists");
  await assert.rejects(svc.create(actor, "44444444-4444-4444-8444-444444444444", { name: "x", endpoint: "https://a.example.com" }), /PROJECT_NOT_FOUND/);
});

test("a new server permits no tools until the allow-list names them; calls outside it are refused before any network traffic", async () => {
  const { svc, calls } = setup();
  const s = await create(svc);
  assert.deepEqual(s.allowedTools, []);
  await assert.rejects(svc.callTool(actor, P, s.id, { tool: "add", arguments: { a: 1 } }), /MCP_TOOL_NOT_PERMITTED/);
  assert.equal(calls.length, 0);
  await svc.update(actor, P, s.id, { allowedTools: ["add", "add"] });
  const r = await svc.callTool(actor, P, s.id, { tool: "add", arguments: { a: 1 } });
  assert.equal(r.text, "ok");
  await assert.rejects(svc.callTool(actor, P, s.id, { tool: "wipe", arguments: {} }), /MCP_TOOL_NOT_PERMITTED/);
  await assert.rejects(svc.callTool(actor, P, s.id, { tool: "add", arguments: { a: "x" } }), /MCP_ARGUMENTS_INVALID/);
  assert.equal(calls.filter((c) => c.method === "tools/call").length, 1);
});

test("discovery marks permitted tools and does not execute anything; disabled servers are not contacted", async () => {
  const { svc, calls } = setup();
  const s = await create(svc, { allowedTools: ["add"] });
  const tools = await svc.discover(actor, P, s.id);
  assert.deepEqual(tools.map((t) => [t.name, t.permitted]), [["add", true], ["wipe", false]]);
  assert.ok(!calls.some((c) => c.method === "tools/call"));
  await svc.update(actor, P, s.id, { enabled: false });
  const before = calls.length;
  await assert.rejects(svc.discover(actor, P, s.id), /MCP_SERVER_DISABLED/);
  await assert.rejects(svc.callTool(actor, P, s.id, { tool: "add", arguments: { a: 1 } }), /MCP_SERVER_DISABLED/);
  assert.equal(calls.length, before);
});

test("private and metadata endpoints are refused by the guarded transport at call time", async () => {
  const store = new m.InMemoryMcpServerStore(); store.projects.add(`${T}/${P}`);
  let fetched = 0;
  const svc = new m.McpRegistryService(store, () => new SafeHttpClient({ fetcher: async () => { fetched++; return new Response("{}"); }, resolveHost: async () => ["169.254.169.254"] }));
  const s = await create(svc, { allowedTools: ["add"] });
  await assert.rejects(svc.discover(actor, P, s.id));
  assert.equal(fetched, 0);
});

test("tenant isolation, limits, removal and audit without payload leakage", async () => {
  const { svc, store, events } = setup();
  const s = await create(svc, { allowedTools: ["add"] });
  const other = { tenantId: OTHER_T, userId: U };
  assert.deepEqual(await svc.list(other, P), []);
  await assert.rejects(svc.update(other, P, s.id, { enabled: false }), /MCP_SERVER_NOT_FOUND/);
  await assert.rejects(svc.callTool(other, P, s.id, { tool: "add" }), /MCP_SERVER_NOT_FOUND/);
  for (let i = 1; i < 20; i++) await create(svc);
  await assert.rejects(create(svc), /MCP_SERVER_LIMIT_REACHED/);
  await svc.remove(actor, P, s.id);
  await assert.rejects(svc.remove(actor, P, s.id), /MCP_SERVER_NOT_FOUND/);
  assert.equal(store.rows.length, 19);
  assert.ok(events.some((e) => e.action === "MCP_SERVER_REMOVED"));
  assert.ok(!JSON.stringify(events).includes("mcp.example.com"), "audit holds ids only");
});

test("routes require permissions and the migration enforces row-level security", () => {
  const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
  assert.match(main, /mcp-servers/);
  assert.match(main, /mcpAction === "call" \? "execution\.submit" : "platform\.manage"/);
  const sql = readFileSync(new URL("../prisma/migrations/0019_mcp_servers/migration.sql", import.meta.url), "utf8");
  assert.match(sql, /FORCE ROW LEVEL SECURITY/);
  assert.match(sql, /POLICY mcp_servers_tenant_isolation/);
});
