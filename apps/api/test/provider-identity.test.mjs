import test from "node:test";
import assert from "node:assert/strict";
import { providerIdentity, providerMark } from "../../web/src/provider-identity.js";
import { providerPresets } from "../../web/src/provider-presets.js";

test("every ready-made provider preset has a distinct visible identity", () => {
  for (const preset of providerPresets) {
    const identity = providerIdentity(preset.key);
    assert.notEqual(identity.name, "Unverified provider", preset.key);
    assert.ok(identity.monogram, `${preset.key} has a monogram`);
    assert.match(identity.color, /^#[0-9a-f]{6}$/i, `${preset.key} has a valid accent colour`);
  }
});

test("provider marks expose accessible names and escape user-controlled labels", () => {
  const html = providerMark("ollama-local", 'Ollama <script>alert("x")</script>');
  assert.match(html, /aria-label="Ollama &lt;script&gt;/);
  assert.match(html, /title="Ollama · Local runtime"/);
  assert.doesNotMatch(html, /<script>/);
});

test("unknown systems use a neutral identity and do not imply vendor verification", () => {
  const identity = providerIdentity("not-a-real-provider");
  assert.equal(identity.name, "Unverified provider");
  assert.equal(identity.verification, "Unverified");
  assert.match(providerMark("not-a-real-provider"), />AI</);
});
