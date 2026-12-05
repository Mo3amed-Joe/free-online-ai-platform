import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
import { mkdtempSync, writeFileSync, chmodSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const root = "../dist/apps/api/src/modules/";
const { CatalogService, integrationRecordOf, INTEGRATION_STATUSES, DETECTABLE_RUNTIMES, DETECTABLE_AGENTS } = require(root + "catalog/index.js");
const { EcosystemService, classifyCost, detectLocalRuntimes, detectCodingAgents, RUNTIME_PROBES, AGENT_DEFINITIONS } = require(root + "ecosystem/index.js");
const { UnifiedGatewayService } = require(root + "providers/unified-gateway.service.js");

const catalog = new CatalogService();
const all = catalog.list({ limit: 200 }).items;
const byId = (id) => all.find((e) => e.id === id);

// ---------- integration records are derived from real code, never from the directory ----------
test("every catalog entry has an integration record and nothing claims real verification", () => {
  assert.ok(all.length >= 150);
  for (const entry of all) {
    assert.ok(entry.integration, entry.id);
    assert.equal(entry.integration.verification.realVerified, false, entry.id);
    assert.ok(["DISCOVERED", "UNDER_REVIEW", "IMPLEMENTED", "UNIT_TESTED"].includes(entry.integration.status), `${entry.id} ${entry.integration.status}`);
  }
  assert.ok(!all.some((e) => ["INTEGRATION_TESTED", "VERIFIED"].includes(e.integration.status)));
  assert.equal(INTEGRATION_STATUSES.length, 11);
});

test("detector coverage tables match the real detector code (no drift)", () => {
  const probeCandidates = new Set(RUNTIME_PROBES.flatMap((p) => p.candidates));
  assert.deepEqual([...DETECTABLE_RUNTIMES].sort(), [...probeCandidates].sort());
  assert.deepEqual([...DETECTABLE_AGENTS].sort(), AGENT_DEFINITIONS.map((a) => a.id).sort());
  for (const id of DETECTABLE_RUNTIMES) assert.ok(byId(id), `runtime ${id} is not in the catalog`);
  for (const id of DETECTABLE_AGENTS) assert.ok(byId(id), `agent ${id} is not in the catalog`);
});

test("systems that only exist in the directory stay DISCOVERED; presets are IMPLEMENTED not tested", () => {
  assert.equal(byId("ollama").integration.systemType, "LOCAL_RUNTIME");
  assert.equal(byId("ollama").integration.keyRequirement, "NO_KEY_POSSIBLE");
  assert.equal(byId("ollama").integration.status, "UNIT_TESTED");
  assert.equal(byId("freellmapi").integration.systemType, "GATEWAY_SOFTWARE");
  assert.equal(byId("freellmapi").integration.keyRequirement, "DEPENDS_ON_UPSTREAM");
  assert.equal(byId("claude-code").integration.systemType, "CODING_AGENT");
  assert.equal(byId("claude-code").integration.status, "IMPLEMENTED");
  assert.match(byId("claude-code").integration.statusBasis, /execution is not implemented/);
  const preset = all.find((e) => e.presetKey && e.integration.adapterFamily === "OPENAI_COMPATIBLE_CONNECTION" && e.integration.status === "IMPLEMENTED");
  assert.ok(preset, "expected at least one preset-only entry");
  assert.equal(preset.integration.blockedOn, "AWAITING_USER_CREDENTIALS");
  const pureDirectory = all.filter((e) => e.integration.adapterFamily === "NONE");
  assert.ok(pureDirectory.length > 50);
  assert.ok(pureDirectory.every((e) => e.integration.status === "DISCOVERED" || e.integration.status === "UNDER_REVIEW"));
});

test("catalog filters by system type, key requirement and integration status", () => {
  const locals = catalog.list({ systemType: "LOCAL_RUNTIME", limit: 200 });
  assert.ok(locals.items.length >= 8 && locals.items.every((e) => e.integration.keyRequirement === "NO_KEY_POSSIBLE"));
  assert.ok(catalog.list({ keyRequirement: "CUSTOMER_KEY", limit: 200 }).total > 30);
  assert.equal(catalog.list({ integrationStatus: "VERIFIED" }).total, 0);
  const facets = catalog.list().facets;
  assert.equal(Object.values(facets.integrationStatuses).reduce((a, b) => a + b, 0), all.length);
});

// ---------- cost classes: unknown is never free ----------
test("cost classification never promotes unknown or unevidenced offers to free", () => {
  const c = (billingMode, freeTierStatus, evidenceVerified = true, selfHostedAllowed = false) => classifyCost({ billingMode, freeTierStatus, evidenceVerified, selfHostedAllowed });
  assert.equal(c("FREE", "VERIFIED_FREE"), "FREE_VERIFIED");
  assert.equal(c("FREE", "VERIFIED_FREE", false), "UNKNOWN_COST");
  assert.equal(c("FREE", "UNKNOWN"), "UNKNOWN_COST");
  assert.equal(c("UNKNOWN", "UNKNOWN"), "UNKNOWN_COST");
  assert.equal(c("FREE_LIMITED", "VERIFIED_LIMITED"), "FREE_LIMITED");
  assert.equal(c("FREE_LIMITED", "VERIFIED_LIMITED", false), "UNKNOWN_COST");
  assert.equal(c("FREE_TRIAL", "TRIAL"), "FREE_TRIAL");
  assert.equal(c("SELF_HOSTED", "UNKNOWN", true, true), "LOCAL");
  assert.equal(c("SELF_HOSTED", "UNKNOWN", true, false), "UNKNOWN_COST");
  assert.equal(c("PAY_PER_TOKEN", "PAID"), "PAID");
  assert.equal(c("SUBSCRIPTION", "UNKNOWN"), "SUBSCRIPTION_REQUIRED");
});

// ---------- local runtime detection ----------
function mockServer(handler) {
  return new Promise((resolve) => { const s = http.createServer(handler); s.listen(0, "127.0.0.1", () => resolve({ s, port: s.address().port })); });
}

test("loopback detection finds a model server, reports candidates, and never verifies identity", async () => {
  const seen = [];
  const { s, port } = await mockServer((req, res) => { seen.push({ url: req.url, auth: req.headers.authorization, cookie: req.headers.cookie }); res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ data: [{ id: "m-1" }, { id: "m-2" }] })); });
  const web = await mockServer((req, res) => { res.writeHead(200, { "content-type": "application/json" }); res.end('{"hello":"world"}'); });
  const redirect = await mockServer((req, res) => { res.writeHead(302, { location: "http://169.254.169.254/" }); res.end(); });
  try {
    const probes = [
      { port, path: "/v1/models", kind: "OPENAI_MODELS", candidates: ["vllm"] },
      { port: web.port, path: "/v1/models", kind: "OPENAI_MODELS", candidates: ["jan"] },
      { port: redirect.port, path: "/v1/models", kind: "OPENAI_MODELS", candidates: ["koboldcpp"] },
      { port: 1, path: "/v1/models", kind: "OPENAI_MODELS", candidates: ["sglang"] },
    ];
    const found = await detectLocalRuntimes({ probes, timeoutMs: 500 });
    assert.equal(found.length, 1);
    assert.deepEqual(found[0].candidates, ["vllm"]);
    assert.equal(found[0].modelCount, 2);
    assert.equal(found[0].identityVerified, false);
    assert.equal(found[0].scope, "API_HOST_LOOPBACK");
    assert.ok(seen.every((r) => r.auth === undefined && r.cookie === undefined), "no credentials are ever sent");
  } finally { s.close(); web.s.close(); redirect.s.close(); }
});

test("an empty but well-formed model list is a server worth connecting; non-loopback hosts are refused", async () => {
  const { s, port } = await mockServer((req, res) => { res.writeHead(200, { "content-type": "application/json" }); res.end('{"models":[]}'); });
  try {
    const found = await detectLocalRuntimes({ probes: [{ port, path: "/api/tags", kind: "OLLAMA_TAGS", candidates: ["ollama"] }] });
    assert.equal(found.length, 1); assert.equal(found[0].modelCount, 0);
    await assert.rejects(detectLocalRuntimes({ host: "169.254.169.254" }), /LOOPBACK_ONLY/);
  } finally { s.close(); }
});

// ---------- coding agent detection ----------
test("coding agent detection only inspects PATH and never runs anything unless asked for a version", async () => {
  const dir = mkdtempSync(join(tmpdir(), "agents-"));
  try {
    const marker = join(dir, "ran");
    writeFileSync(join(dir, "claude"), `#!/bin/sh\necho ran > ${marker}\necho "claude 9.9.9"\n`); chmodSync(join(dir, "claude"), 0o755);
    writeFileSync(join(dir, "codex"), "not executable"); chmodSync(join(dir, "codex"), 0o644);
    const found = await detectCodingAgents({ pathValue: dir });
    const claude = found.find((a) => a.id === "claude-code");
    assert.equal(claude.installed, true);
    assert.equal(claude.command, "claude");
    assert.ok(!JSON.stringify(found).includes(dir), "no filesystem path leaks");
    assert.equal(claude.version, null);
    assert.equal(found.find((a) => a.id === "codex-cli").installed, false);
    assert.ok(found.every((a) => a.execution === "AWAITING_RUNTIME_APPROVAL" && a.authentication === "UNKNOWN" && a.headless === "UNKNOWN"));
    const { existsSync } = await import("node:fs");
    assert.equal(existsSync(marker), false, "detection did not execute the agent");
    const probed = await detectCodingAgents({ pathValue: dir, probeVersions: true });
    assert.equal(probed.find((a) => a.id === "claude-code").version, "claude 9.9.9");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("detection endpoints require provider.manage before doing any work", async () => {
  let probed = 0;
  const denied = { assertPermission: async () => { throw new Error("FORBIDDEN"); } };
  const service = new EcosystemService({ listConnections: async () => [], getConnection: async () => null }, denied);
  await assert.rejects(service.detectRuntimes({ tenantId: "t", userId: "u", projectId: "" }, { probes: [{ port: 1, path: "/", kind: "OPENAI_MODELS", candidates: [] }], fetchImpl: async () => { probed++; return { ok: false, status: 500, json: async () => ({}) }; } }), /FORBIDDEN/);
  await assert.rejects(service.detectAgents({ tenantId: "t", userId: "u", projectId: "" }, { pathValue: "/nonexistent" }), /FORBIDDEN/);
  assert.equal(probed, 0);
});

// ---------- routing decision record ----------
test("every execution records a routing decision with billing source and no credential", async () => {
  const calls = [];
  const provider = { id: "p1", key: "gw", name: "P", baseUrl: "https://gw.example.com/v1", status: "ACTIVE", billingMode: "UNKNOWN", freeTierStatus: "UNKNOWN", timeoutMs: 5000, secretReference: "r", providerType: "OPENAI_COMPATIBLE", authenticationType: "BEARER", customHeaders: {}, healthStatus: "AVAILABLE", aggregatorGateway: true, gatewayFlavor: "litellm" };
  const model = { modelId: "m1", capabilities: ["TEXT_GENERATION"], enabled: true, privacyApproved: true, billingMode: "FREE", freeTierStatus: "VERIFIED_FREE", contextWindow: 1000, maxOutputTokens: 100 };
  const service = new UnifiedGatewayService(
    { findByKey: async () => provider, listActive: async () => [provider], findModel: async () => model },
    { get: () => ({ supports: () => true, execute: async () => ({ output: "ok" }) }) },
    { resolve: async () => "sk-SECRET-VALUE" },
    { record: async (x) => { calls.push(x); } },
  );
  await service.execute({ providerKey: "gw", modelKey: "m1", operation: "CHAT", messages: [{ role: "user", content: "hi" }], requestId: "r1" }, { tenantId: "t", projectId: "p" });
  assert.equal(calls.length, 1);
  const d = calls[0].decision;
  assert.equal(d.requestedModel, "m1"); assert.equal(d.resolvedModel, "m1");
  assert.equal(d.gateway, "litellm"); assert.equal(d.accessMode, "GATEWAY");
  assert.equal(d.costClass, "FREE_VERIFIED"); assert.equal(d.policy, "FREE_ONLY");
  assert.ok(!JSON.stringify(calls).includes("sk-SECRET-VALUE"));
});
