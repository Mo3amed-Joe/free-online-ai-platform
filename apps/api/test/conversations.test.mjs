import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const m = require("../dist/apps/api/src/modules/conversations/conversation.service.js");
const alice = { tenantId: "t1", projectId: "p1", userId: "alice" };
function setup(handler) {
  const store = new m.InMemoryConversationStore(); const seen = [];
  const router = { execute: async (raw, scope) => { seen.push({ raw, scope }); return handler ? handler(raw) : { providerKey: "gw", modelKey: "m", result: { output: `echo:${raw.messages.at(-1).content}`, usage: { inputTokens: 3, outputTokens: 4 } } }; } };
  return { store, seen, svc: new m.ConversationService(store, router) };
}

test("conversations persist the exchange, keep order, and record provider/model/usage only", async () => {
  const { svc } = setup(); const c = await svc.create(alice, { title: "T" });
  const a = await svc.send(alice, c.id, { content: "one" });
  assert.deepEqual([a.role, a.content, a.providerKey, a.usage], ["assistant", "echo:one", "gw", { inputTokens: 3, outputTokens: 4 }]);
  await svc.send(alice, c.id, { content: "two" });
  const got = await svc.get(alice, c.id);
  assert.deepEqual(got.messages.map((x) => [x.role, x.content]), [["user", "one"], ["assistant", "echo:one"], ["user", "two"], ["assistant", "echo:two"]]);
  assert.equal((await svc.list(alice)).items.length, 1);
});

test("history sent upstream carries earlier turns, is bounded, and always starts with a user turn", async () => {
  const { svc, seen } = setup(); const c = await svc.create(alice, {});
  for (let i = 0; i < 30; i++) await svc.send(alice, c.id, { content: `m${i}` });
  const last = seen.at(-1).raw.messages;
  assert.ok(last.length <= m.HISTORY_MESSAGES && last.length > 2); assert.equal(last[0].role, "user"); assert.equal(last.at(-1).content, "m29");
  const big = "x".repeat(40_000); await svc.send(alice, c.id, { content: big }); await svc.send(alice, c.id, { content: big });
  const total = seen.at(-1).raw.messages.reduce((n, x) => n + x.content.length, 0);
  assert.ok(total <= m.HISTORY_CHARS + 40_000 && seen.at(-1).raw.messages.at(-1).content === big);
});

test("a conversation belongs to its user, project and tenant", async () => {
  const { svc } = setup(); const c = await svc.create(alice, {});
  for (const other of [{ ...alice, userId: "bob" }, { ...alice, projectId: "p2" }, { ...alice, tenantId: "t2" }]) {
    await assert.rejects(svc.get(other, c.id), /CONVERSATION_NOT_FOUND/); await assert.rejects(svc.send(other, c.id, { content: "x" }), /CONVERSATION_NOT_FOUND/);
    await assert.rejects(svc.remove(other, c.id), /CONVERSATION_NOT_FOUND/); assert.deepEqual((await svc.list(other)).items, []);
  }
  await svc.remove(alice, c.id); await assert.rejects(svc.get(alice, c.id), /CONVERSATION_NOT_FOUND/);
});

test("the router receives the caller's project scope and the free-only selection rules", async () => {
  const { svc, seen } = setup(); const c = await svc.create(alice, {});
  await svc.send(alice, c.id, { content: "a" }); await svc.send(alice, c.id, { content: "b", model: "gw/m" });
  assert.deepEqual(seen[0].scope, { tenantId: "t1", projectId: "p1" }); assert.deepEqual(seen[0].raw.selection, {}); assert.equal(seen[0].raw.maxFallbacks, 1);
  assert.deepEqual(seen[1].raw.selection, { providerKey: "gw", modelKey: "m" }); assert.equal(seen[1].raw.maxFallbacks, 0);
});

test("a failed model call keeps the user turn, writes no answer, and surfaces the safe code", async () => {
  const { svc, store } = setup(() => { throw new Error("MODEL_BLOCKED_BY_FREE_ONLY_POLICY"); }); const c = await svc.create(alice, {});
  await assert.rejects(svc.send(alice, c.id, { content: "hi" }), /MODEL_BLOCKED_BY_FREE_ONLY_POLICY/);
  assert.deepEqual(store.rows.map((r) => r.role), ["user"]);
});

test("input validation and limits", async () => {
  const { svc } = setup(); const c = await svc.create(alice, {});
  for (const bad of [{}, { content: "" }, { content: "x", extra: 1 }, { content: "x", maxTokens: 0 }, { content: "x", model: "bad model" }]) await assert.rejects(svc.send(alice, c.id, bad));
  await assert.rejects(svc.create(alice, { title: "" })); await assert.rejects(svc.create(alice, { nope: 1 }));
  for (let i = 0; i < m.MAX_MESSAGES_PER_CONVERSATION / 2; i++) await svc.send(alice, c.id, { content: "x" });
  await assert.rejects(svc.send(alice, c.id, { content: "x" }), /CONVERSATION_FULL/);
});

test("migration forces tenant+project RLS and the routes require execution.submit and project access", () => {
  const sql = readFileSync(new URL("../prisma/migrations/0018_conversations/migration.sql", import.meta.url), "utf8");
  assert.equal((sql.match(/FORCE ROW LEVEL SECURITY/g) ?? []).length, 2); assert.equal((sql.match(/app\.project_id/g) ?? []).length, 4);
  const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8"); const i = main.indexOf("const conversationMatch");
  const block = main.slice(i, i + 800); assert.match(block, /"execution\.submit"/); assert.match(block, /requireWorkflowProjectAccess/);
});
