import test from "node:test";
import assert from "node:assert/strict";
import { getProviderPreset, providerPresets } from "../../apps/web/src/provider-presets.js";

test("provider presets use unique keys and explicit OpenAI-compatible endpoints", () => {
  const keys = providerPresets.map((preset) => preset.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(providerPresets.length >= 3);
  for (const preset of providerPresets) {
    assert.equal(preset.providerType, "OPENAI_COMPATIBLE");
    assert.equal(new URL(preset.baseUrl).protocol, "https:");
    assert.equal(new URL(preset.documentationUrl).protocol, "https:");
    assert.equal(preset.requiresApiKey, true);
  }
});

test("cloud presets never imply free pricing or free-tier eligibility", () => {
  for (const preset of providerPresets) {
    assert.equal(preset.pricingMode, "UNKNOWN");
    assert.equal(preset.freeTierStatus, "UNKNOWN");
  }
});

test("preset lookup rejects unknown identifiers", () => {
  assert.equal(getProviderPreset("not-a-provider"), null);
  assert.equal(getProviderPreset("groq").baseUrl, "https://api.groq.com/openai/v1");
});
