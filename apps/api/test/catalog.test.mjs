import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { CatalogService, CATALOG_SEED } = require("../dist/apps/api/src/modules/catalog/index.js");
const service = new CatalogService();

test("slugs are unique and every entry is conservative", () => {
  const ids = CATALOG_SEED.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const e of CATALOG_SEED) {
    assert.equal(e.identityStatus, "UNVERIFIED", e.id);
    assert.equal(e.freeTierStatus, "UNKNOWN", e.id);
    assert.ok(e.categories.length > 0 && e.sources.length > 0, e.id);
    assert.ok(["DIRECTORY_ONLY", "PRESET_AVAILABLE"].includes(e.connectorState), e.id);
  }
});

test("owner-flagged uncertain names have no invented site", () => {
  for (const name of ["naraRouter", "navyai", "agnes-ai", "routeway", "bazaarlink", "ainative-studio", "kaeso"]) {
    const e = service.get(name.toLowerCase());
    assert.ok(e, name);
    assert.equal(e.listedSite, null, name);
    assert.equal(e.needsIdentityResearch, true, name);
  }
  assert.equal(service.get("devpass").needsIdentityResearch, true);
});

test("duplicates across lists merge into one multi-category entry", () => {
  const fal = service.list({ q: "fal.ai" });
  assert.equal(fal.total, 1);
  assert.ok(fal.items[0].categories.length >= 3);
  assert.equal(service.list({ q: "hugging face" }).total, 1);
  assert.equal(service.get("ovhcloud").categories.includes("INFERENCE_PROVIDER"), true);
});

test("all 19 web presets are mapped and only presets are PRESET_AVAILABLE", () => {
  const presets = service.list({ connectorState: "PRESET_AVAILABLE", limit: 200 });
  assert.equal(presets.total, 19);
  for (const e of presets.items) assert.ok(e.presetKey, e.id);
  const others = service.list({ connectorState: "DIRECTORY_ONLY", limit: 200 });
  for (const e of others.items) assert.equal(e.presetKey, null);
});

test("owner categories are all represented and coverage is in the expected range", () => {
  const all = service.list({ limit: 200 });
  for (const c of ["CODING_CLIENT", "API_AGGREGATOR", "SELF_HOSTED_GATEWAY", "DIRECT_PROVIDER", "INFERENCE_PROVIDER", "CLOUD_PLATFORM", "LOCAL_SERVER", "MEDIA_PROVIDER", "API_MANAGEMENT_GATEWAY", "MCP_A2A_GATEWAY"]) {
    assert.ok(all.facets.categories[c] > 0, c);
  }
  assert.equal(service.list({ category: "CODING_CLIENT" }).total, 17);
  assert.ok(all.total >= 170 && all.total <= 200, `unexpected total ${all.total}`);
});

test("search, pagination and bounds", () => {
  assert.ok(service.list({ q: "groq" }).items.some((e) => e.id === "groq"));
  assert.equal(service.list({ limit: 5 }).items.length, 5);
  assert.equal(service.list({ limit: 9999 }).items.length <= 200, true);
  assert.equal(service.get("does-not-exist"), undefined);
  assert.match(service.list().notice, /Directory only/);
});
