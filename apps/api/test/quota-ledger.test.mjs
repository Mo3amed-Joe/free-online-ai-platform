import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const m = "../dist/apps/api/src/modules/";
const { QuotaLedgerService, InMemoryQuotaLedgerRepository, windowStart, windowEnd, QuotaLimitsPutSchema } = require(m + "providers/quota-ledger.js");
const { UnifiedGatewayService } = require(m + "providers/unified-gateway.service.js");
const { SmartModelRouterService } = require(m + "model-intelligence/smart-model-router.service.js");

const scopeA = { tenantId: "tenant-a", projectId: "p" };
const scopeB = { tenantId: "tenant-b", projectId: "p" };
let now = new Date("2026-12-05T10:30:20Z");
const clock = () => now;
const svc = () => new QuotaLedgerService(new InMemoryQuotaLedgerRepository(), clock);

test("windows are UTC calendar windows", () => {
  assert.equal(windowStart("MINUTE", now).toISOString(), "2026-12-05T10:30:00.000Z");
  assert.equal(windowStart("DAY", now).toISOString(), "2026-12-05T00:00:00.000Z");
  assert.equal(windowStart("MONTH", now).toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(windowEnd("MONTH", windowStart("MONTH", new Date("2026-12-31T23:59:59Z"))).toISOString(), "2027-01-01T00:00:00.000Z");
  assert.equal(windowEnd("MINUTE", windowStart("MINUTE", now)).toISOString(), "2026-12-05T10:31:00.000Z");
});

test("no declared limit means nothing is enforced, but usage is still measured", async () => {
  const q = svc();
  for (let i = 0; i < 5; i++) { await q.assertWithinLimits(scopeA, { providerId: "p1", modelKey: "m" }); await q.record(scopeA, { providerId: "p1", modelKey: "m", tokens: 10 }); }
  const s = await q.status(scopeA, "p1");
  assert.deepEqual(s.limits, []); assert.deepEqual(s.usage.DAY, { requests: 5, tokens: 50 }); assert.deepEqual(s.usage.MONTH, { requests: 5, tokens: 50 });
});

test("request limits block the next call before it is sent, per window", async () => {
  const q = svc(); await q.setLimits(scopeA, "p1", { limits: [{ metric: "REQUESTS", period: "MINUTE", limitValue: 2 }] });
  for (let i = 0; i < 2; i++) { await q.assertWithinLimits(scopeA, { providerId: "p1", modelKey: "m" }); await q.record(scopeA, { providerId: "p1", modelKey: "m" }); }
  await assert.rejects(q.assertWithinLimits(scopeA, { providerId: "p1", modelKey: "m" }), /PROVIDER_QUOTA_EXCEEDED/);
  const before = now; now = new Date("2026-12-05T10:31:01Z");
  await q.assertWithinLimits(scopeA, { providerId: "p1", modelKey: "m" }); // new minute window
  now = before;
});

test("token limits use the caller's bound (max_tokens) as the estimate", async () => {
  const q = svc(); await q.setLimits(scopeA, "p1", { limits: [{ metric: "TOKENS", period: "DAY", limitValue: 100 }] });
  await q.record(scopeA, { providerId: "p1", modelKey: "m", tokens: 80 });
  await q.assertWithinLimits(scopeA, { providerId: "p1", modelKey: "m", estimatedTokens: 20 });
  await assert.rejects(q.assertWithinLimits(scopeA, { providerId: "p1", modelKey: "m", estimatedTokens: 21 }), /PROVIDER_QUOTA_EXCEEDED/);
  await q.assertWithinLimits(scopeA, { providerId: "p1", modelKey: "m" }); // unknown estimate: only measured usage is checked
});

test("model-scoped limits apply only to that model; provider-scoped limits to all", async () => {
  const q = svc(); await q.setLimits(scopeA, "p1", { limits: [{ metric: "REQUESTS", period: "DAY", limitValue: 1, modelKey: "small" }, { metric: "REQUESTS", period: "DAY", limitValue: 3 }] });
  await q.record(scopeA, { providerId: "p1", modelKey: "small" });
  await assert.rejects(q.assertWithinLimits(scopeA, { providerId: "p1", modelKey: "small" }), /PROVIDER_QUOTA_EXCEEDED/);
  await q.assertWithinLimits(scopeA, { providerId: "p1", modelKey: "big" });
  await q.record(scopeA, { providerId: "p1", modelKey: "big" }); await q.record(scopeA, { providerId: "p1", modelKey: "big" });
  await assert.rejects(q.assertWithinLimits(scopeA, { providerId: "p1", modelKey: "big" }), /PROVIDER_QUOTA_EXCEEDED/);
});

test("ledgers are isolated per tenant and per provider", async () => {
  const repo = new InMemoryQuotaLedgerRepository(); const q = new QuotaLedgerService(repo, clock);
  await q.setLimits(scopeA, "p1", { limits: [{ metric: "REQUESTS", period: "DAY", limitValue: 1 }] });
  await q.record(scopeA, { providerId: "p1", modelKey: "m" });
  await assert.rejects(q.assertWithinLimits(scopeA, { providerId: "p1", modelKey: "m" }), /PROVIDER_QUOTA_EXCEEDED/);
  await q.assertWithinLimits(scopeB, { providerId: "p1", modelKey: "m" }); await q.assertWithinLimits(scopeA, { providerId: "p2", modelKey: "m" });
  assert.deepEqual((await q.status(scopeB, "p1")).usage.DAY, { requests: 0, tokens: 0 });
});

test("status reports used, remaining and the reset time; declared source is explicit", async () => {
  const q = svc(); await q.setLimits(scopeA, "p1", { limits: [{ metric: "TOKENS", period: "MONTH", limitValue: 1000 }] });
  await q.record(scopeA, { providerId: "p1", modelKey: "m", tokens: 400 });
  const [row] = (await q.status(scopeA, "p1")).limits;
  assert.deepEqual(row, { modelKey: null, metric: "TOKENS", period: "MONTH", limitValue: 1000, used: 400, remaining: 600, windowStart: "2026-12-01T00:00:00.000Z", resetsAt: "2027-01-01T00:00:00.000Z", source: "USER_DECLARED" });
});

test("limit input is validated: positive integers, known enums, no duplicates", () => {
  for (const bad of [{ limits: [{ metric: "COST", period: "DAY", limitValue: 1 }] }, { limits: [{ metric: "REQUESTS", period: "WEEK", limitValue: 1 }] }, { limits: [{ metric: "REQUESTS", period: "DAY", limitValue: 0 }] }, { limits: [{ metric: "REQUESTS", period: "DAY", limitValue: 1.5 }] }, { limits: [{ metric: "REQUESTS", period: "DAY", limitValue: 1, extra: 1 }] }, { limits: [{ metric: "REQUESTS", period: "DAY", limitValue: 1 }, { metric: "REQUESTS", period: "DAY", limitValue: 2 }] }, { limits: [], extra: 1 }])
    assert.throws(() => QuotaLimitsPutSchema.parse(bad));
  assert.doesNotThrow(() => QuotaLimitsPutSchema.parse({ limits: [] }));
});

// ---- gateway integration ----
const provider = { id: "p1", key: "gw", name: "P", baseUrl: "https://gw.example.com/v1", status: "ACTIVE", billingMode: "UNKNOWN", freeTierStatus: "UNKNOWN", timeoutMs: 5000, secretReference: "r", providerType: "OPENAI_COMPATIBLE", authenticationType: "BEARER", customHeaders: {}, healthStatus: "AVAILABLE" };
const model = { modelId: "m1", capabilities: ["TEXT_GENERATION"], enabled: true, privacyApproved: true, billingMode: "FREE", freeTierStatus: "VERIFIED_FREE", contextWindow: 1000, maxOutputTokens: 100 };
const req = { providerKey: "gw", modelKey: "m1", operation: "CHAT", messages: [{ role: "user", content: "hi" }], requestId: "r1", parameters: {} };
function gateway(quota, adapter) {
  let sent = 0;
  const a = adapter ?? { supports: () => true, execute: async () => { sent++; return { output: "ok", usage: { inputTokens: 3, outputTokens: 4 } }; }, executeStream: async function* () { sent++; yield { type: "delta", text: "a" }; yield { type: "done", usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 } }; } };
  const g = new UnifiedGatewayService({ findByKey: async () => provider, listActive: async () => [provider], findModel: async () => model }, { get: () => a }, { resolve: async () => "k" }, { record: async () => {} }, undefined, quota);
  return { g, sent: () => sent };
}
test("gateway counts usage, enforces declared limits before sending, and never breaks an answer if accounting fails", async () => {
  const q = svc(); await q.setLimits(scopeA, "p1", { limits: [{ metric: "REQUESTS", period: "DAY", limitValue: 2 }] });
  const { g, sent } = gateway(q);
  await g.execute(req, scopeA); for await (const _ of g.stream(req, scopeA)) { /* drain */ }
  assert.equal(sent(), 2);
  assert.deepEqual((await q.status(scopeA, "p1")).usage.DAY, { requests: 2, tokens: 9 });
  await assert.rejects(g.execute(req, scopeA), /PROVIDER_QUOTA_EXCEEDED/);
  await assert.rejects((async () => { for await (const _ of g.stream(req, scopeA)) { /* */ } })(), /PROVIDER_QUOTA_EXCEEDED/);
  assert.equal(sent(), 2, "nothing was sent once the limit was reached");
  const broken = { assertWithinLimits: async () => {}, record: async () => { throw new Error("db down"); } };
  assert.equal((await gateway(broken).g.execute(req, scopeA)).output, "ok");
});
test("a failed upstream attempt still counts as a request", async () => {
  const q = svc(); const failing = { supports: () => true, execute: async () => { throw new Error("PROVIDER_UPSTREAM_UNAVAILABLE"); } };
  await assert.rejects(gateway(q, failing).g.execute(req, scopeA), /PROVIDER_UPSTREAM_UNAVAILABLE/);
  assert.deepEqual((await q.status(scopeA, "p1")).usage.DAY, { requests: 1, tokens: 0 });
});
test("router falls back to another provider when one is over its declared quota", async () => {
  const models = [{ key: "m1", providerKey: "a" }, { key: "m2", providerKey: "b" }];
  const selection = { select: async (raw) => ({ model: models.find((x) => !(raw.excludedModels ?? []).includes(`${x.providerKey}:${x.key}`)), score: 1, reasons: [] }) };
  const gateway = { execute: async (r) => { if (r.providerKey === "a") throw new Error("PROVIDER_QUOTA_EXCEEDED"); return { output: "from-b" }; } };
  const out = await new SmartModelRouterService(selection, gateway).execute({ selection: {}, operation: "CHAT", messages: [{ role: "user", content: "x" }], requestId: "r", maxFallbacks: 1 }, scopeA);
  assert.equal(out.providerKey, "b"); assert.equal(out.fallbackCount, 1);
});
