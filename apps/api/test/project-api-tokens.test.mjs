import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const m = require("../dist/apps/api/src/modules/authentication/project-api-token.service.js");
const T = "11111111-1111-4111-8111-111111111111", P = "22222222-2222-4222-8222-222222222222", U = "33333333-3333-4333-8333-333333333333";
const actor = { tenantId: T, userId: U };
function setup() {
  const store = new m.InMemoryProjectTokenStore(); store.projects.add(`${T}/${P}`);
  let now = new Date("2026-12-05T00:00:00Z"); const events = [];
  const svc = new m.ProjectApiTokenService(store, () => now, { record: async (e) => { events.push(e); } });
  return { store, svc, events, advance: (ms) => { now = new Date(now.getTime() + ms); } };
}

test("a token is shown once, stored only as a hash, and verifies for its own project", async () => {
  const { store, svc } = setup();
  const created = await svc.create(actor, P, { name: "ci" });
  assert.match(created.token, /^fapt_[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/);
  assert.ok(!JSON.stringify(store.rows).includes(created.token), "plaintext never stored");
  assert.ok(!JSON.stringify(await svc.list(actor, P)).includes(created.token.split(".")[1]), "listing never exposes the secret");
  assert.deepEqual(await svc.verify(created.token, P), { tenantId: T, projectId: P, userId: U, tokenId: created.id });
  assert.ok((await svc.list(actor, P))[0].lastUsedAt);
});

test("tokens are refused for another project, after revocation, after expiry, and when malformed or tampered", async () => {
  const { svc, advance } = setup();
  const t = await svc.create(actor, P, { name: "a", expiresInDays: 1 });
  assert.equal(await svc.verify(t.token, "44444444-4444-4444-8444-444444444444"), null);
  for (const bad of ["", "fapt_", "fapt_x.y", `fapt_${T}.short`, t.token + "x", t.token.slice(0, -1) + (t.token.endsWith("A") ? "B" : "A"), `fapt_${T}.${"a".repeat(300)}`, "Bearer " + t.token, t.token.replace(T, "55555555-5555-4555-8555-555555555555")])
    assert.equal(await svc.verify(bad, P), null, bad.slice(0, 30));
  advance(2 * 86_400_000);
  assert.equal(await svc.verify(t.token, P), null, "expired");
  const t2 = await svc.create(actor, P, { name: "b" });
  assert.ok(await svc.verify(t2.token, P));
  await svc.revoke(actor, P, t2.id);
  assert.equal(await svc.verify(t2.token, P), null, "revoked");
  await assert.rejects(svc.revoke(actor, P, t2.id), /PROJECT_TOKEN_NOT_FOUND/);
});

test("creation validates input, requires an existing project, caps the count, and audits without the secret", async () => {
  const { svc, events } = setup();
  for (const bad of [{}, { name: "" }, { name: "x", expiresInDays: 0 }, { name: "x", expiresInDays: 9999 }, { name: "x", extra: 1 }]) await assert.rejects(svc.create(actor, P, bad));
  await assert.rejects(svc.create(actor, "66666666-6666-4666-8666-666666666666", { name: "x" }), /PROJECT_NOT_FOUND/);
  const t = await svc.create(actor, P, { name: "audited" });
  assert.ok(!JSON.stringify(events).includes(t.token.split(".")[1]));
  assert.equal(events[0].action, "PROJECT_API_TOKEN_CREATED");
  for (let i = 0; i < 24; i++) await svc.create(actor, P, { name: `n${i}` });
  await assert.rejects(svc.create(actor, P, { name: "over" }), /PROJECT_TOKEN_LIMIT_REACHED/);
});

test("tenants cannot see or use each other's tokens", async () => {
  const { svc, store } = setup(); const other = "77777777-7777-4777-8777-777777777777";
  const t = await svc.create(actor, P, { name: "a" });
  assert.deepEqual(await svc.list({ tenantId: other }, P), []);
  assert.equal(await svc.verify(t.token.replace(T, other), P), null);
  assert.equal(store.rows.length, 1);
});

test("the migration enforces tenant isolation and stores no plaintext column; main.ts scopes tokens to compat routes", () => {
  const sql = readFileSync(new URL("../prisma/migrations/0017_project_api_tokens/migration.sql", import.meta.url), "utf8");
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/); assert.match(sql, /FORCE ROW LEVEL SECURITY/); assert.match(sql, /app\.tenant_id/);
  assert.ok(!/"token"\s+TEXT/.test(sql));
  const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
  assert.match(main, /isProjectToken\(presented\)/); assert.match(main, /compatRoute \? await projectTokens\.verify/);
});
