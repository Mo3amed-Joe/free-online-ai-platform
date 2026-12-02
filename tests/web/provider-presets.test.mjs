import test from "node:test";
import assert from "node:assert/strict";
import { getProviderPreset, providerPresets } from "../../apps/web/src/provider-presets.js";

test("provider presets use unique keys and explicit compatible endpoints", () => {
  const keys = providerPresets.map((preset) => preset.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(providerPresets.length >= 7);
  for (const preset of providerPresets) {
    const base = new URL(preset.baseUrl);
    assert.equal(new URL(preset.documentationUrl).protocol, "https:");
    if (preset.providerType === "LOCAL_OPENAI_COMPATIBLE") {
      assert.equal(base.protocol, "http:");
      assert.equal(base.hostname, "host.docker.internal");
      if (["freellmapi", "litellm-local", "bifrost-local"].includes(preset.key)) {
        assert.equal(preset.requiresApiKey, true);
        assert.equal(preset.pricingMode, "SELF_HOSTED");
        assert.equal(preset.freeTierStatus, "UNKNOWN");
      } else {
        assert.equal(preset.requiresApiKey, false);
        assert.equal(preset.pricingMode, "SELF_HOSTED");
      }
    } else {
      assert.equal(preset.providerType, "OPENAI_COMPATIBLE");
      assert.equal(base.protocol, "https:");
      assert.equal(preset.requiresApiKey, true);
      assert.equal(preset.pricingMode, "UNKNOWN");
    }
  }
});

test("cloud presets never imply free pricing or free-tier eligibility", () => {
  for (const preset of providerPresets.filter((entry) => entry.providerType === "OPENAI_COMPATIBLE")) {
    assert.equal(preset.pricingMode, "UNKNOWN");
    assert.equal(preset.freeTierStatus, "UNKNOWN");
  }
});

test("local presets are explicitly self-hosted and do not require cloud credentials", () => {
  for (const key of ["ollama-local", "lm-studio-local"]) {
    const preset = getProviderPreset(key);
    assert.ok(preset);
    assert.equal(preset.providerType, "LOCAL_OPENAI_COMPATIBLE");
    assert.equal(preset.requiresApiKey, false);
    assert.equal(preset.pricingMode, "SELF_HOSTED");
  }
});

test("self-hosted gateway presets require their own gateway keys and keep upstream billing unknown", () => {
  const litellm = getProviderPreset("litellm-local");
  assert.ok(litellm);
  assert.equal(litellm.baseUrl, "http://host.docker.internal:4000/v1");
  assert.equal(litellm.requiresApiKey, true);
  assert.equal(litellm.pricingMode, "SELF_HOSTED");
  assert.equal(litellm.freeTierStatus, "UNKNOWN");

  const bifrost = getProviderPreset("bifrost-local");
  assert.ok(bifrost);
  assert.equal(bifrost.baseUrl, "http://host.docker.internal:8080/v1");
  assert.equal(bifrost.requiresApiKey, true);
  assert.equal(bifrost.pricingMode, "SELF_HOSTED");
  assert.equal(bifrost.freeTierStatus, "UNKNOWN");
});

test("FreeLLMAPI preset requires its unified key and keeps upstream model billing unknown", () => {
  const preset = getProviderPreset("freellmapi");
  assert.ok(preset);
  assert.equal(preset.providerType, "LOCAL_OPENAI_COMPATIBLE");
  assert.equal(preset.baseUrl, "http://host.docker.internal:3001/v1");
  assert.equal(preset.requiresApiKey, true);
  assert.equal(preset.pricingMode, "SELF_HOSTED");
  assert.equal(preset.freeTierStatus, "UNKNOWN");
});

test("Bifrost local gateway preset uses the documented OpenAI-compatible endpoint and requires a virtual key", () => {
  const preset = getProviderPreset("bifrost-local");
  assert.ok(preset);
  assert.equal(preset.providerType, "LOCAL_OPENAI_COMPATIBLE");
  assert.equal(preset.baseUrl, "http://host.docker.internal:8080/v1");
  assert.equal(preset.requiresApiKey, true);
  assert.equal(preset.pricingMode, "SELF_HOSTED");
  assert.equal(preset.freeTierStatus, "UNKNOWN");
});

test("LiteLLM local gateway preset uses the documented OpenAI-compatible endpoint and requires a gateway key", () => {
  const preset = getProviderPreset("litellm-local");
  assert.ok(preset);
  assert.equal(preset.providerType, "LOCAL_OPENAI_COMPATIBLE");
  assert.equal(preset.baseUrl, "http://host.docker.internal:4000/v1");
  assert.equal(preset.requiresApiKey, true);
  assert.equal(preset.pricingMode, "SELF_HOSTED");
  assert.equal(preset.freeTierStatus, "UNKNOWN");
});

test("preset lookup rejects unknown identifiers", () => {
  assert.equal(getProviderPreset("not-a-provider"), null);
  assert.equal(getProviderPreset("groq").baseUrl, "https://api.groq.com/openai/v1");
});
