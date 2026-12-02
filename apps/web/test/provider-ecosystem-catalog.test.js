import test from "node:test";
import assert from "node:assert/strict";
import { ecosystemCatalog, ecosystemCatalogItems, ecosystemCatalogUniqueCount } from "../src/provider-ecosystem-catalog.js";

test("catalog groups are uniquely identified and non-empty", () => {
  assert.ok(ecosystemCatalog.length > 0);
  assert.equal(new Set(ecosystemCatalog.map((group) => group.kind)).size, ecosystemCatalog.length);
  for (const group of ecosystemCatalog) {
    assert.ok(group.category.trim());
    assert.ok(group.names.length > 0);
    assert.equal(new Set(group.names).size, group.names.length, `duplicate within ${group.category}`);
  }
});

test("every catalog entry remains unverified and excluded from free classification", () => {
  assert.ok(ecosystemCatalogItems.length > 0);
  for (const item of ecosystemCatalogItems) {
    assert.equal(item.integrationStatus, "CATALOG_ONLY");
    assert.equal(item.billingClass, "UNKNOWN");
    assert.equal(item.verificationState, "UNVERIFIED");
  }
});

test("the supplied discovery inventory is present without treating it as verified integration", () => {
  const names = new Set(ecosystemCatalogItems.map((item) => item.name));
  for (const name of [
    "Tencent Hunyuan", "DevPass", "GoModel", "Respan Gateway", "ThinkWatch",
    "Shepherd Model Gateway", "Traceloop Hub", "LLM-API-Key-Proxy", "YoloRouter",
    "LLMIO", "AISIX", "NadirClaw", "TokenHub", "AI Suite", "Kaeso",
    "CPA-Manager-Plus", "metapi", "Claude Code Router", "opencodex",
    "GitHub Models", "Pollinations", "LLM7", "AI Horde", "NaraRouter",
    "NavyAI", "Agnes AI", "Routeway", "BazaarLink", "AINative Studio"
  ]) assert.ok(names.has(name), `missing catalog entry: ${name}`);
  assert.ok(ecosystemCatalogUniqueCount >= names.size);
});
