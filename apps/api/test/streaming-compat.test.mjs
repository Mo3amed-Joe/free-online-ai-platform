import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const m = "../dist/apps/api/src/modules/";
const { UnifiedGatewayService } = require(m + "providers/unified-gateway.service.js");
const { SmartModelRouterService } = require(m + "model-intelligence/smart-model-router.service.js");
const C = require(m + "providers/compat-protocols.js");
const { runCompat, compatFailure } = require(m + "providers/compat-handler.js");

const provider = (over = {}) => ({ id: "p1", key: "gw", name: "P", baseUrl: "https://gw.example.com/v1", status: "ACTIVE", billingMode: "UNKNOWN", freeTierStatus: "UNKNOWN", timeoutMs: 5000, secretReference: "r", providerType: "OPENAI_COMPATIBLE", authenticationType: "BEARER", customHeaders: {}, healthStatus: "AVAILABLE", ...over });
const freeModel = { modelId: "m1", capabilities: ["TEXT_GENERATION"], enabled: true, privacyApproved: true, billingMode: "FREE", freeTierStatus: "VERIFIED_FREE", contextWindow: 1000, maxOutputTokens: 100 };
const SECRET = "sk-SECRET-VALUE-xyz";
const req = { providerKey: "gw", modelKey: "m1", operation: "CHAT", messages: [{ role: "user", content: "hi" }], requestId: "r1" };
const scope = { tenantId: "t", projectId: "p" };
async function collect(it) { const out = []; for await (const e of it) out.push(e); return out; }

function gatewayWith({ prov = provider(), model = freeModel, adapter }) {
  const recorded = []; let sent = 0;
  const a = adapter ?? { supports: (op) => op === "CHAT_STREAM" || op === "CHAT", execute: async () => ({ output: "x" }), executeStream: async function* () { sent++; yield { type: "delta", text: "A" }; yield { type: "delta", text: "B" }; yield { type: "done", finishReason: "stop", usage: { inputTokens: 2, outputTokens: 2, totalTokens: 4 } }; } };
  const svc = new UnifiedGatewayService({ findByKey: async () => prov, listActive: async () => [prov], findModel: async () => model }, { get: () => a }, { resolve: async () => SECRET }, { record: async (x) => { recorded.push(x); } });
  return { svc, recorded, sent: () => sent };
}

// ---------------- gateway streaming keeps every policy ----------------
test("gateway.stream yields events and records one usage row with the routing decision", async () => {
  const { svc, recorded } = gatewayWith({});
  const events = await collect(svc.stream(req, scope));
  assert.equal(events.filter((e) => e.type === "delta").map((e) => e.text).join(""), "AB");
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0].operation, "CHAT_STREAM"); assert.equal(recorded[0].success, true);
  assert.deepEqual(recorded[0].usage, { inputTokens: 2, outputTokens: 2, totalTokens: 4 });
  assert.equal(recorded[0].decision.policy, "FREE_ONLY"); assert.equal(recorded[0].decision.costClass, "FREE_VERIFIED");
  assert.ok(!JSON.stringify(recorded).includes(SECRET));
});
test("gateway.stream applies the free-only policy, health and capability checks before sending anything", async () => {
  for (const [name, over, code] of [
    ["paid model", { model: { ...freeModel, billingMode: "PAY_PER_TOKEN", freeTierStatus: "PAID" } }, /MODEL_BLOCKED_BY_FREE_ONLY_POLICY/],
    ["unknown cost", { model: { ...freeModel, freeTierStatus: "UNKNOWN" } }, /MODEL_BLOCKED_BY_FREE_ONLY_POLICY/],
    ["unhealthy", { prov: provider({ healthStatus: "UNKNOWN" }) }, /PROVIDER_HEALTH_CHECK_REQUIRED/],
    ["capability", { model: { ...freeModel, capabilities: ["EMBEDDINGS"] } }, /MODEL_CAPABILITY_MISMATCH/],
    ["no streaming support", { adapter: { supports: (op) => op === "CHAT", execute: async () => ({ output: "x" }) } }, /PROVIDER_OPERATION_UNSUPPORTED/],
  ]) {
    const g = gatewayWith(over);
    await assert.rejects(collect(g.svc.stream(req, scope)), code, name);
    assert.equal(g.sent(), 0, `${name}: nothing was sent upstream`);
    assert.equal(g.recorded.length, 0);
  }
  await assert.rejects(collect(gatewayWith({}).svc.stream({ ...req, operation: "EMBEDDINGS" }, scope)), /PROVIDER_OPERATION_UNSUPPORTED/);
});
test("gateway.stream records a failure and an abandoned stream, never chunk text", async () => {
  const failing = { supports: () => true, executeStream: async function* () { yield { type: "delta", text: "SECRET-TEXT" }; throw new Error("PROVIDER_UPSTREAM_UNAVAILABLE"); } };
  const g = gatewayWith({ adapter: failing });
  await assert.rejects(collect(g.svc.stream(req, scope)), /PROVIDER_UPSTREAM_UNAVAILABLE/);
  assert.equal(g.recorded[0].success, false); assert.equal(g.recorded[0].errorCode, "PROVIDER_UPSTREAM_UNAVAILABLE");
  assert.ok(!JSON.stringify(g.recorded).includes("SECRET-TEXT"));
  const g2 = gatewayWith({});
  for await (const e of g2.svc.stream(req, scope)) { break; }
  assert.equal(g2.recorded.length, 1); assert.equal(g2.recorded[0].success, false); assert.equal(g2.recorded[0].errorCode, "STREAM_ABANDONED");
});
test("gateway.stream honours caller cancellation", async () => {
  const slow = { supports: () => true, executeStream: async function* (r) { yield { type: "delta", text: "a" }; await new Promise((res, rej) => r.signal.addEventListener("abort", () => rej(new Error("x")))); } };
  const g = gatewayWith({ adapter: slow }); const ac = new AbortController();
  const it = g.svc.stream(req, scope, ac.signal); await it.next(); setTimeout(() => ac.abort(), 5);
  await assert.rejects(it.next(), /PROVIDER_CANCELLED/);
  assert.equal(g.recorded[0].errorCode, "PROVIDER_CANCELLED");
});

// ---------------- routed streaming: fallback only before output ----------------
function routerWith(streamFor) {
  const models = [{ key: "m1", providerKey: "a" }, { key: "m2", providerKey: "b" }];
  const selection = { select: async (raw) => { const ex = raw.excludedModels ?? []; const pick = models.find((x) => !ex.includes(`${x.providerKey}:${x.key}`) && (!raw.providerKey || raw.providerKey === x.providerKey)); if (!pick) throw new Error("NO_COMPATIBLE_MODEL"); return { model: pick, score: 1, reasons: ["picked"] }; } };
  const gateway = { stream: (r) => streamFor(r.providerKey) };
  return new SmartModelRouterService(selection, gateway);
}
const smart = (over = {}) => ({ selection: {}, operation: "CHAT", messages: [{ role: "user", content: "hi" }], requestId: "r", maxFallbacks: 1, ...over });
test("router.stream falls back before the first delta, but never after output started", async () => {
  const r1 = routerWith((p) => (async function* () { if (p === "a") throw new Error("PROVIDER_UPSTREAM_UNAVAILABLE"); yield { type: "delta", text: "ok" }; yield { type: "done" }; })());
  const ev = await collect(r1.stream(smart(), scope));
  assert.deepEqual(ev[0], { type: "route", providerKey: "b", modelKey: "m2", fallbackCount: 1, selectionReasons: ["picked", "Fallback after PROVIDER_UPSTREAM_UNAVAILABLE from m1"] });
  const r2 = routerWith((p) => (async function* () { yield { type: "delta", text: "partial" }; throw new Error("PROVIDER_UPSTREAM_UNAVAILABLE"); })());
  const got = []; await assert.rejects((async () => { for await (const e of r2.stream(smart(), scope)) got.push(e); })(), /PROVIDER_UPSTREAM_UNAVAILABLE/);
  assert.equal(got.filter((e) => e.type === "route").length, 1, "no second model was tried mid-answer");
  const r3 = routerWith(() => (async function* () { throw new Error("MODEL_BLOCKED_BY_FREE_ONLY_POLICY"); })());
  await assert.rejects(collect(r3.stream(smart(), scope)), /MODEL_BLOCKED_BY_FREE_ONLY_POLICY/);
  await assert.rejects(collect(r3.stream(smart({ operation: "EMBEDDINGS" }), scope)), /MODEL_OPERATION_UNSUPPORTED/);
});

// ---------------- protocol translation ----------------
test("anthropic request parsing: system, blocks, params; rejects tools and non-text", () => {
  const c = C.parseAnthropicMessages({ model: "auto", max_tokens: 10, system: [{ type: "text", text: "S" }], messages: [{ role: "user", content: [{ type: "text", text: "a" }, { type: "text", text: "b" }] }], temperature: 0.1, stop_sequences: ["x"], stream: true });
  assert.deepEqual(c.messages, [{ role: "system", content: "S" }, { role: "user", content: "a\nb" }]);
  assert.deepEqual(c.parameters, { max_tokens: 10, temperature: 0.1, stop: ["x"] }); assert.equal(c.stream, true);
  assert.throws(() => C.parseAnthropicMessages({ model: "auto", max_tokens: 1, messages: [{ role: "user", content: "x" }], tools: [{ name: "t" }] }), /not supported/);
  assert.throws(() => C.parseAnthropicMessages({ model: "auto", max_tokens: 1, messages: [{ role: "user", content: [{ type: "image" }] }] }), /text only/);
  assert.throws(() => C.parseAnthropicMessages({ model: "auto", messages: [{ role: "user", content: "x" }] }), /max_tokens is required/);
  assert.doesNotThrow(() => C.parseAnthropicMessages({ model: "auto", max_tokens: 1, messages: [{ role: "user", content: "x" }], tools: [] }));
});
test("responses request parsing: string and item input, instructions, developer role", () => {
  const c = C.parseResponses({ model: "gw/m1", instructions: "I", input: [{ role: "developer", content: "d" }, { role: "user", content: [{ type: "input_text", text: "u" }] }], max_output_tokens: 7 });
  assert.deepEqual(c.messages, [{ role: "system", content: "I" }, { role: "system", content: "d" }, { role: "user", content: "u" }]); assert.deepEqual(c.parameters, { max_tokens: 7 });
  assert.deepEqual(C.parseResponses({ model: "a", input: "hi" }).messages, [{ role: "user", content: "hi" }]);
  assert.throws(() => C.parseResponses({ model: "a", input: "x", tools: [{}] }), /not supported/);
  assert.throws(() => C.parseResponses({ model: "a", input: [{ type: "function_call_output" }] }), /not supported/);
  assert.throws(() => C.parseResponses({ model: "a" }), /input is required/);
});
test("model selector: auto or providerKey/modelId only", () => {
  assert.deepEqual(C.parseCompatModel("auto"), { auto: true });
  assert.deepEqual(C.parseCompatModel("openrouter/meta/llama-3:free"), { auto: false, providerKey: "openrouter", modelKey: "meta/llama-3:free" });
  for (const bad of ["", undefined, "noslash", "/x", "UPPER/x", "a/"]) assert.throws(() => C.parseCompatModel(bad), /model/);
});
test("anthropic stream encoder emits the documented event sequence", () => {
  const e = C.anthropicStreamEncoder("gw/m1");
  const out = e.encode({ type: "delta", text: "Hi" }) + e.encode({ type: "delta", text: "!" }) + e.encode({ type: "done", finishReason: "length", usage: { inputTokens: 3, outputTokens: 2 } });
  assert.deepEqual([...out.matchAll(/^event: (.+)$/gm)].map((x) => x[1]), ["message_start", "content_block_start", "content_block_delta", "content_block_delta", "content_block_stop", "message_delta", "message_stop"]);
  assert.match(out, /"stop_reason":"max_tokens"/); assert.match(out, /"output_tokens":2/);
  assert.match(C.anthropicStreamEncoder("m").encode({ type: "done" }), /message_start[\s\S]*message_stop/, "empty answer still produces a valid stream");
});
test("responses stream encoder emits created, deltas, done and completed with usage", () => {
  const e = C.responsesStreamEncoder("gw/m1");
  const out = e.encode({ type: "delta", text: "a" }) + e.encode({ type: "delta", text: "b" }) + e.encode({ type: "done", usage: { inputTokens: 1, outputTokens: 2, totalTokens: 3 } });
  assert.deepEqual([...out.matchAll(/^event: (.+)$/gm)].map((x) => x[1]), ["response.created", "response.output_item.added", "response.output_text.delta", "response.output_text.delta", "response.output_text.done", "response.completed"]);
  assert.match(out, /"text":"ab"/); assert.match(out, /"total_tokens":3/);
});

// ---------------- handler: statuses, safety, framing ----------------
function io() { const o = { status: 0, body: null, chunks: [], began: false, ended: false }; return Object.assign(o, { json: (s, b) => { o.status = s; o.body = b; }, beginStream: () => { o.began = true; }, write: (c) => o.chunks.push(c), end: () => { o.ended = true; }, isClosed: () => false }); }
const okRouter = { execute: async () => ({ result: { output: "hello", usage: { inputTokens: 1, outputTokens: 1 }, finishReason: "stop", providerRequestId: "up_1" }, providerKey: "gw", modelKey: "m1", fallbackCount: 0, selectionReasons: [] }), stream: async function* () { yield { type: "route", providerKey: "gw", modelKey: "m1", fallbackCount: 0, selectionReasons: [] }; yield { type: "delta", text: "hey" }; yield { type: "done", usage: { inputTokens: 1, outputTokens: 1 } }; } };
test("handler: non-streaming messages and responses return client-format bodies", async () => {
  const a = io(); await runCompat("messages", { model: "gw/m1", max_tokens: 5, messages: [{ role: "user", content: "hi" }] }, okRouter, scope, a);
  assert.equal(a.status, 200); assert.equal(a.body.type, "message"); assert.equal(a.body.content[0].text, "hello"); assert.equal(a.body.model, "gw/m1"); assert.equal(a.body.id, "up_1");
  const b = io(); await runCompat("responses", { model: "auto", input: "hi" }, okRouter, scope, b);
  assert.equal(b.status, 200); assert.equal(b.body.object, "response"); assert.equal(b.body.output[0].content[0].text, "hello"); assert.equal(b.body.usage.total_tokens, 2);
});
test("handler: streaming writes SSE frames; explicit model pins the provider and disables fallback", async () => {
  let seen;
  const router = { ...okRouter, stream: async function* (smartReq) { seen = smartReq; yield* okRouter.stream(); } };
  const a = io(); await runCompat("messages", { model: "gw/m1", max_tokens: 5, stream: true, messages: [{ role: "user", content: "hi" }] }, router, scope, a);
  assert.ok(a.began && a.ended); assert.match(a.chunks.join(""), /content_block_delta[\s\S]*"text":"hey"[\s\S]*message_stop/);
  assert.deepEqual(seen.selection, { providerKey: "gw", modelKey: "m1" }); assert.equal(seen.maxFallbacks, 0);
  await runCompat("responses", { model: "auto", input: "x", stream: true }, router, scope, io()); assert.equal(seen.maxFallbacks, 1);
});
test("handler: errors become safe statuses, never leak upstream detail, and mid-stream errors are framed", async () => {
  const boom = (code) => ({ ...okRouter, execute: async () => { throw new Error(code); }, stream: async function* () { throw new Error(code); } });
  for (const [code, status] of [["MODEL_BLOCKED_BY_FREE_ONLY_POLICY", 403], ["NO_COMPATIBLE_MODEL", 404], ["PROVIDER_RATE_LIMITED", 429], ["PROVIDER_AUTHENTICATION_FAILED", 502], ["PROVIDER_UPSTREAM_UNAVAILABLE", 502]]) {
    const a = io(); await runCompat("messages", { model: "auto", max_tokens: 1, messages: [{ role: "user", content: "x" }] }, boom(code), scope, a);
    assert.equal(a.status, status, code); assert.equal(a.body.type, "error");
    const b = io(); await runCompat("responses", { model: "auto", input: "x" }, boom(code), scope, b); assert.ok(b.body.error.message);
  }
  const weird = io(); await runCompat("messages", { model: "auto", max_tokens: 1, messages: [{ role: "user", content: "x" }] }, boom(`failed with key ${SECRET}`), scope, weird);
  assert.ok(!JSON.stringify(weird.body).includes(SECRET)); assert.equal(weird.status, 502);
  const bad = io(); await runCompat("messages", { model: "auto", messages: [] }, okRouter, scope, bad); assert.equal(bad.status, 400);
  const mid = { ...okRouter, stream: async function* () { yield { type: "route", providerKey: "gw", modelKey: "m1", fallbackCount: 0, selectionReasons: [] }; yield { type: "delta", text: "a" }; throw new Error("PROVIDER_UPSTREAM_UNAVAILABLE"); } };
  const s = io(); await runCompat("messages", { model: "auto", max_tokens: 1, stream: true, messages: [{ role: "user", content: "x" }] }, mid, scope, s);
  assert.ok(s.ended); assert.match(s.chunks.join(""), /event: error/);
  assert.equal(compatFailure(new Error("lowercase detail")).code, "UPSTREAM_ERROR");
});
