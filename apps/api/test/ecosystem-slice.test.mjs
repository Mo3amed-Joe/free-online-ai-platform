import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = "../dist/apps/api/src/modules/";
const { resolveSystem, safeQuery, systemRecordFields } = require(root + "providers/gateway-systems.js");
const { ProviderDefinitionSchema, ProviderUpdateSchema } = require(root + "providers/provider.schemas.js");
const { EcosystemService } = require(root + "ecosystem/index.js");
const { OpenAICompatibleAdapter } = require(root + "providers/openai-compatible.adapter.js");
const { UnifiedGatewayService } = require(root + "providers/unified-gateway.service.js");

const LOCAL = "LOCAL_OPENAI_COMPATIBLE";
const REMOTE = "OPENAI_COMPATIBLE";

// ---------- identity: a connection's key proves nothing ----------
test("a custom key cannot hide an aggregator: declared flavor wins over the key", () => {
  const s = resolveSystem({ key: "my-nice-local-llm", providerType: LOCAL, metadata: { gatewayFlavor: "freellmapi" } });
  assert.equal(s.flavor, "freellmapi");
  assert.equal(s.aggregator, true);
  assert.equal(s.selfHostedOffersAllowed, false);
  assert.equal(s.basis, "DECLARED");
});

test("an undeclared local server fails closed for SELF_HOSTED claims", () => {
  const s = resolveSystem({ key: "ollama-local-copy", providerType: LOCAL, metadata: {} });
  assert.equal(s.systemKind, "UNCLASSIFIED");
  assert.equal(s.selfHostedOffersAllowed, false);
});

test("only a declared local runtime on a local connector may claim SELF_HOSTED", () => {
  assert.equal(resolveSystem({ key: "x1", providerType: LOCAL, metadata: { gatewayFlavor: "ollama" } }).selfHostedOffersAllowed, true);
  assert.equal(resolveSystem({ key: "x1", providerType: REMOTE, metadata: { gatewayFlavor: "ollama" } }).selfHostedOffersAllowed, false);
  for (const flavor of ["litellm", "omniroute", "bifrost", "freellmapi"]) {
    assert.equal(resolveSystem({ key: "x1", providerType: LOCAL, metadata: { gatewayFlavor: flavor } }).selfHostedOffersAllowed, false, flavor);
  }
});

test("legacy preset keys keep their classification, including OmniRoute (previously unguarded)", () => {
  const map = { freellmapi: "freellmapi", "litellm-local": "litellm", "omniroute-local": "omniroute", "bifrost-local": "bifrost", "ollama-local": "ollama" };
  for (const [key, flavor] of Object.entries(map)) {
    const s = resolveSystem({ key, providerType: LOCAL, metadata: {} });
    assert.equal(s.flavor, flavor);
    assert.equal(s.basis, "LEGACY_PRESET_KEY");
  }
  assert.equal(resolveSystem({ key: "omniroute-local", providerType: LOCAL, metadata: {} }).aggregator, true);
});

test("discovery filter is never inferred from the flavor or the key; only explicit", () => {
  assert.equal(resolveSystem({ key: "gw", providerType: LOCAL, metadata: { gatewayFlavor: "freellmapi" } }).discoveryQuery, undefined);
  assert.deepEqual(resolveSystem({ key: "gw", providerType: LOCAL, metadata: { gatewayFlavor: "freellmapi", discoveryQuery: { execution_status: "ready" } } }).discoveryQuery, { execution_status: "ready" });
  // The public FreeLLMAPI release documents no such parameter, so legacy rows no longer send one.
  assert.equal(resolveSystem({ key: "freellmapi", providerType: LOCAL, metadata: {} }).discoveryQuery, undefined);
});

test("safeQuery rejects injection and oversize input", () => {
  assert.equal(safeQuery({ a: "b&c=d" }), undefined);
  assert.equal(safeQuery({ "a b": "c" }), undefined);
  assert.equal(safeQuery({ a: "x".repeat(61) }), undefined);
  assert.equal(safeQuery({ a: 1 }), undefined);
  assert.equal(safeQuery(Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`k${i}`, "v"]))), undefined);
  assert.deepEqual(safeQuery({ status: "ready" }), { status: "ready" });
});

test("usage endpoint support is limited to FreeLLMAPI-flavored connections", () => {
  assert.equal(systemRecordFields({ key: "a1", providerType: LOCAL, metadata: { gatewayFlavor: "freellmapi" } }).usageSnapshotSupported, true);
  assert.equal(systemRecordFields({ key: "a1", providerType: LOCAL, metadata: { gatewayFlavor: "litellm" } }).usageSnapshotSupported, false);
  assert.equal(systemRecordFields({ key: "freellmapi", providerType: REMOTE, metadata: {} }).usageSnapshotSupported, true);
});

// ---------- input validation / secrets ----------
const base = { key: "gw1", name: "Gateway", providerType: REMOTE, baseUrl: "https://gw.example.com/v1", customHeaders: {} };
test("schemas reject unknown flavors, bad discovery queries and auth headers", () => {
  assert.ok(ProviderDefinitionSchema.safeParse({ ...base, metadata: { gatewayFlavor: "litellm" } }).success);
  assert.ok(!ProviderDefinitionSchema.safeParse({ ...base, metadata: { gatewayFlavor: "evil" } }).success);
  assert.ok(!ProviderDefinitionSchema.safeParse({ ...base, metadata: { discoveryQuery: { a: "x&y" } } }).success);
  assert.ok(!ProviderDefinitionSchema.safeParse({ ...base, customHeaders: { Authorization: "Bearer sk-secret" } }).success);
  assert.ok(!ProviderUpdateSchema.safeParse({ metadata: { gatewayFlavor: "evil" } }).success);
  assert.ok(!ProviderDefinitionSchema.safeParse({ ...base, baseUrl: "https://user:pw@gw.example.com/v1" }).success);
});

// ---------- ecosystem read model ----------
const NOW = Date.parse("2026-12-05T12:00:00Z");
const offer = (over = {}) => ({
  schemaVersion: 1, billingClass: "FREE_PERMANENT", verificationState: "VERIFIED", accountRequirements: [], regions: [], quotaWindows: [],
  capabilities: [], privacy: { trainingUse: "NO", retention: "NONE" },
  evidence: [{ kind: "PRICING", url: "https://example.com/pricing", source: "OFFICIAL_PROVIDER", capturedAt: "2026-12-01T00:00:00Z" }],
  verifiedAt: "2026-12-01T00:00:00Z", expiresAt: "2027-01-01T00:00:00Z",
  provenance: { sourceKind: "AGGREGATOR", sourceId: "gw", upstreamProviderId: "groq" }, ...over,
});
const model = (over = {}) => ({
  modelId: "m1", displayName: "M1", enabled: true, privacyApproved: true, billingMode: "FREE", freeTierStatus: "VERIFIED_FREE",
  officialDocumentationUrl: "https://example.com/m1", metadata: { ecosystem: offer() }, lastVerifiedAt: null, ...over,
});
const row = (over = {}) => ({
  id: "c1", key: "gw1", displayName: "Gateway", providerType: REMOTE, baseUrl: "https://gw.example.com/v1", enabled: true, status: "ACTIVE",
  billingMode: "UNKNOWN", freeTierStatus: "UNKNOWN", metadata: { gatewayFlavor: "litellm" }, hasCredential: true,
  lastSuccessfulTest: null, lastErrorCode: null, lastModelSync: null,
  latestHealth: { available: true, checkedAt: new Date(NOW - 60_000), latencyMs: 40, errorCode: null }, models: [model()], ...over,
});
const allow = { assertPermission: async () => {} };
const reader = (rows) => ({ listConnections: async () => rows, getConnection: async (_a, id) => rows.find((r) => r.id === id) ?? null });
const actor = { tenantId: "t", userId: "u", projectId: "" };
const svc = (rows, auth = allow) => new EcosystemService(reader(rows), auth, () => NOW);

test("permission is enforced before any data is read", async () => {
  let reads = 0;
  const denied = { assertPermission: async () => { throw new Error("FORBIDDEN"); } };
  const service = new EcosystemService({ listConnections: async () => { reads++; return []; }, getConnection: async () => { reads++; return null; } }, denied, () => NOW);
  await assert.rejects(service.listSystems(actor), /FORBIDDEN/);
  await assert.rejects(service.getSystem(actor, "c1"), /FORBIDDEN/);
  assert.equal(reads, 0);
});

test("connection state is derived only from a real, fresh health check", async () => {
  const state = async (latestHealth) => (await svc([row({ latestHealth })]).listSystems(actor)).items[0].connection.state;
  assert.equal(await state(null), "NEVER_TESTED");
  assert.equal(await state({ available: true, checkedAt: new Date(NOW - 60_000), latencyMs: 1, errorCode: null }), "VERIFIED");
  assert.equal(await state({ available: true, checkedAt: new Date(NOW - 10 * 60_000), latencyMs: 1, errorCode: null }), "STALE");
  assert.equal(await state({ available: false, checkedAt: new Date(NOW - 1000), latencyMs: 1, errorCode: "PROVIDER_NETWORK_ERROR" }), "FAILED");
  // lastSuccessfulTest alone (no fresh health row) must not count as verified.
  const r = row({ latestHealth: null, lastSuccessfulTest: new Date(NOW - 1000) });
  assert.equal((await svc([r]).listSystems(actor)).items[0].connection.state, "NEVER_TESTED");
});

test("a model is free-route eligible only with fresh connection, enabled, verified-free cost and live evidence", async () => {
  const detail = async (r) => (await svc([r]).getSystem(actor, "c1")).models[0].freeRoute;
  assert.deepEqual(await detail(row()), { eligible: true, blockedBy: [] });
  assert.ok((await detail(row({ latestHealth: null }))).blockedBy.includes("CONNECTION_NOT_VERIFIED"));
  assert.ok((await detail(row({ models: [model({ enabled: false })] }))).blockedBy.includes("MODEL_NOT_ENABLED"));
  assert.ok((await detail(row({ models: [model({ billingMode: "UNKNOWN", freeTierStatus: "UNKNOWN", metadata: {} })] }))).blockedBy.includes("COST_NOT_VERIFIED_FREE"));
  assert.ok((await detail(row({ models: [model({ metadata: {} })] }))).blockedBy.includes("COST_EVIDENCE_MISSING"));
  assert.ok((await detail(row({ models: [model({ metadata: { ecosystem: offer({ expiresAt: "2026-12-04T00:00:00Z" }) } })] }))).blockedBy.includes("COST_EVIDENCE_EXPIRED"));
  assert.ok((await detail(row({ models: [model({ billingMode: "FREE_LIMITED", freeTierStatus: "VERIFIED_LIMITED" })] }))).blockedBy.includes("QUOTA_ENFORCEMENT_UNAVAILABLE"));
  assert.ok((await detail(row({ models: [model({ privacyApproved: false })] }))).blockedBy.includes("PRIVACY_NOT_APPROVED"));
  assert.ok((await detail(row({ enabled: false }))).blockedBy.includes("PROVIDER_DISABLED"));
});

test("a model seen through a gateway is never trusted as SELF_HOSTED", async () => {
  const claim = model({ billingMode: "SELF_HOSTED", freeTierStatus: "UNKNOWN", metadata: {} });
  const viaGateway = (await svc([row({ providerType: LOCAL, metadata: { gatewayFlavor: "freellmapi" }, models: [claim] })]).getSystem(actor, "c1")).models[0].freeRoute;
  assert.ok(viaGateway.blockedBy.includes("SELF_HOSTED_CLAIM_NOT_ALLOWED_FOR_THIS_SYSTEM"));
  const viaRuntime = (await svc([row({ providerType: LOCAL, metadata: { gatewayFlavor: "ollama" }, models: [claim] })]).getSystem(actor, "c1")).models[0].freeRoute;
  assert.equal(viaRuntime.eligible, true);
});

test("responses never contain credentials or raw configuration", async () => {
  const secret = "sk-SUPER-SECRET-VALUE";
  const r = row({ metadata: { gatewayFlavor: "litellm", note: secret }, customHeaders: { "x-api-key": secret }, credentialId: "cred-1", ciphertext: secret });
  const service = svc([r]);
  const json = JSON.stringify([await service.listSystems(actor), await service.getSystem(actor, "c1")]);
  assert.ok(!json.includes(secret));
  for (const forbidden of ["credentialId", "ciphertext", "customHeaders", "apiKey", "authTag", "\"metadata\""]) assert.ok(!json.includes(forbidden), forbidden);
  assert.equal(JSON.parse(json)[0].items[0].hasCredential, true);
});

test("system identity is never reported as verified", async () => {
  for (const meta of [{ gatewayFlavor: "freellmapi" }, {}]) {
    const v = (await svc([row({ metadata: meta })]).listSystems(actor)).items[0];
    assert.equal(v.identity.verified, false);
  }
});

// ---------- adapter: optional capabilities are probed, not assumed ----------
const resolveHost = async () => ["93.184.216.34"];
const jsonResponse = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const adapter = (fetcher, options = {}) => new OpenAICompatibleAdapter("gw1", "https://gw.example.com/v1", fetcher, options, resolveHost);

test("usage is unsupported unless declared, and a rejected usage endpoint means 'not offered'", async () => {
  await assert.rejects(adapter(async () => jsonResponse(200, {})).getUsage("k"), /PROVIDER_USAGE_UNSUPPORTED/);
  await assert.rejects(adapter(async () => jsonResponse(404, {}), { usageSnapshot: true }).getUsage("k"), /PROVIDER_USAGE_UNSUPPORTED/);
  const ok = { month: "2026-12", resetsAt: "2027-01-01T00:00:00Z", requests: 1, tokens: 2, byPlatform: [], byKey: [] };
  assert.equal((await adapter(async () => jsonResponse(200, ok), { usageSnapshot: true }).getUsage("k")).tokens, 2);
  await assert.rejects(adapter(async () => jsonResponse(200, { month: "bad" }), { usageSnapshot: true }).getUsage("k"), /PROVIDER_USAGE_RESPONSE_INVALID/);
});

test("model discovery sends a vendor query only when explicitly configured", async () => {
  const urls = [];
  const fetcher = async (url) => { urls.push(String(url)); return jsonResponse(200, { data: [{ id: "a" }, { id: 5 }] }); };
  assert.deepEqual(await adapter(fetcher).discoverModels("k"), ["a"]);
  await adapter(fetcher, { modelDiscoveryQuery: { execution_status: "ready" } }).discoverModels("k");
  assert.ok(!urls[0].includes("?"));
  assert.ok(urls[1].endsWith("/models?execution_status=ready"));
});

test("the adapter refuses private destinations and never echoes the credential", async () => {
  const privateAdapter = new OpenAICompatibleAdapter("gw1", "https://gw.example.com/v1", async () => jsonResponse(200, {}), {}, async () => ["10.0.0.5"]);
  await assert.rejects(privateAdapter.discoverModels("sk-LEAK"), (e) => /PROVIDER_DESTINATION_NOT_ALLOWED/.test(e.message) && !String(e.stack).includes("sk-LEAK"));
});

// ---------- gateway policy uses declared identity, not the key ----------
function gateway(provider, model) {
  const calls = [];
  const service = new UnifiedGatewayService(
    { findByKey: async () => provider, listActive: async () => [provider], findModel: async () => model },
    { get: () => ({ supports: () => true, execute: async () => ({ output: "ok" }) }) },
    { resolve: async () => "k" },
    { record: async (x) => { calls.push(x); } },
  );
  return { service, calls };
}
const prov = (over = {}) => ({ id: "p1", key: "innocent-name", name: "P", baseUrl: "https://gw.example.com/v1", status: "ACTIVE", billingMode: "UNKNOWN", freeTierStatus: "UNKNOWN", timeoutMs: 5000, secretReference: "r", providerType: REMOTE, authenticationType: "BEARER", customHeaders: {}, healthStatus: "AVAILABLE", ...over });
const gm = (over = {}) => ({ modelId: "m1", capabilities: ["TEXT_GENERATION"], enabled: true, privacyApproved: true, billingMode: "FREE", freeTierStatus: "VERIFIED_FREE", contextWindow: 1000, maxOutputTokens: 100, ...over });
const req = (modelKey = "m1") => ({ providerKey: "innocent-name", modelKey, operation: "CHAT", messages: [{ role: "user", content: "hi" }], requestId: "r1" });
const scope = { tenantId: "t", projectId: "p" };

test("gateway blocks SELF_HOSTED offers unless the serving system is a declared local runtime", async () => {
  const selfHosted = gm({ billingMode: "SELF_HOSTED", freeTierStatus: "UNKNOWN" });
  await assert.rejects(gateway(prov({ providerType: LOCAL, aggregatorGateway: true, selfHostedOffersAllowed: false }), selfHosted).service.execute(req(), scope), /AGGREGATOR_UPSTREAM_MODEL_CANNOT_BE_SELF_HOSTED/);
  await assert.rejects(gateway(prov({ providerType: LOCAL }), selfHosted).service.execute(req(), scope), /AGGREGATOR_UPSTREAM_MODEL_CANNOT_BE_SELF_HOSTED/);
  const ok = await gateway(prov({ providerType: LOCAL, selfHostedOffersAllowed: true }), selfHosted).service.execute(req(), scope);
  assert.equal(ok.output, "ok");
});

test("virtual aggregator routes are blocked by declared identity, whatever the key is", async () => {
  const g = prov({ aggregatorGateway: true });
  await assert.rejects(gateway(g, gm()).service.execute(req("auto"), scope), /AGGREGATOR_VIRTUAL_ROUTE_REQUIRES_UPSTREAM_POLICY/);
  await assert.rejects(gateway(g, gm()).service.execute(req("fusion"), scope), /AGGREGATOR_VIRTUAL_ROUTE_REQUIRES_UPSTREAM_POLICY/);
  assert.equal((await gateway(g, gm()).service.execute(req("m1"), scope)).output, "ok");
});

test("unverified cost and stale health never reach the provider", async () => {
  await assert.rejects(gateway(prov(), gm({ billingMode: "UNKNOWN", freeTierStatus: "UNKNOWN" })).service.execute(req(), scope), /MODEL_BLOCKED_BY_FREE_ONLY_POLICY/);
  await assert.rejects(gateway(prov({ healthStatus: "UNKNOWN" }), gm()).service.execute(req(), scope), /PROVIDER_HEALTH_CHECK_REQUIRED/);
});

// ---------- regression: a PATCH must not reset fields it does not name ----------
test("a partial update carries only the fields that were sent (no schema defaults)", () => {
  const parsed = ProviderUpdateSchema.parse({ name: "Renamed" });
  assert.deepEqual(Object.keys(parsed), ["name"]);
  const withFlavor = ProviderUpdateSchema.parse({ metadata: { gatewayFlavor: "litellm" } });
  assert.deepEqual(Object.keys(withFlavor), ["metadata"]);
});
