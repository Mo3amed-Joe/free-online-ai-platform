import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const enc = require("../dist/apps/api/src/modules/secrets/encryption.js");
const k = () => randomBytes(32).toString("base64");

function withEnv(vars, fn) {
  const keys = ["SECRETS_KEYRING", "SECRETS_ACTIVE_KEY_VERSION", "SECRETS_MASTER_KEY", "SECRETS_KEY_VERSION"];
  const saved = Object.fromEntries(keys.map((x) => [x, process.env[x]]));
  for (const x of keys) delete process.env[x];
  Object.assign(process.env, vars);
  try { return fn(); } finally {
    for (const x of keys) saved[x] === undefined ? delete process.env[x] : (process.env[x] = saved[x]);
  }
}

test("legacy single master key still round-trips and reports v1", () => {
  withEnv({ SECRETS_MASTER_KEY: k() }, () => {
    const e = enc.encryptSecret("sk-test");
    assert.equal(e.keyVersion, "v1");
    assert.equal(enc.decryptSecret(e), "sk-test");
  });
});

test("rotation: old ciphertext decrypts with its own version after active key changes", () => {
  const k1 = k(), k2 = k();
  const old = withEnv({ SECRETS_KEYRING: `v1:${k1}`, SECRETS_ACTIVE_KEY_VERSION: "v1" }, () => enc.encryptSecret("old-secret"));
  withEnv({ SECRETS_KEYRING: `v1:${k1},v2:${k2}`, SECRETS_ACTIVE_KEY_VERSION: "v2" }, () => {
    assert.equal(enc.decryptSecret(old), "old-secret");
    const fresh = enc.encryptSecret("new-secret");
    assert.equal(fresh.keyVersion, "v2");
    assert.equal(enc.decryptSecret(fresh), "new-secret");
  });
});

test("removing a key version fails closed", () => {
  const k1 = k(), k2 = k();
  const old = withEnv({ SECRETS_KEYRING: `v1:${k1}`, SECRETS_ACTIVE_KEY_VERSION: "v1" }, () => enc.encryptSecret("x"));
  withEnv({ SECRETS_KEYRING: `v2:${k2}`, SECRETS_ACTIVE_KEY_VERSION: "v2" }, () => {
    assert.throws(() => enc.decryptSecret(old), /SECRET_KEY_VERSION_UNAVAILABLE/);
  });
});

test("wrong key under same version fails authentication", () => {
  const old = withEnv({ SECRETS_MASTER_KEY: k() }, () => enc.encryptSecret("x"));
  withEnv({ SECRETS_MASTER_KEY: k() }, () => assert.throws(() => enc.decryptSecret(old)));
});

test("misconfiguration is rejected", () => {
  withEnv({}, () => assert.throws(() => enc.loadKeyring(), /not configured/));
  withEnv({ SECRETS_KEYRING: `v1:${k()}` }, () => assert.throws(() => enc.loadKeyring(), /ACTIVE_KEY_VERSION is required/));
  withEnv({ SECRETS_KEYRING: `v1:${k()}`, SECRETS_ACTIVE_KEY_VERSION: "v9" }, () => assert.throws(() => enc.loadKeyring(), /not present/));
  withEnv({ SECRETS_KEYRING: "v1:c2hvcnQ=" , SECRETS_ACTIVE_KEY_VERSION: "v1" }, () => assert.throws(() => enc.loadKeyring(), /32 bytes/));
  const a = k();
  withEnv({ SECRETS_KEYRING: `v1:${a},v1:${a}`, SECRETS_ACTIVE_KEY_VERSION: "v1" }, () => assert.throws(() => enc.loadKeyring(), /duplicate/));
  withEnv({ SECRETS_KEYRING: `v1:${k()}`, SECRETS_MASTER_KEY: k(), SECRETS_ACTIVE_KEY_VERSION: "v1" }, () => assert.throws(() => enc.loadKeyring(), /conflicts/));
});
