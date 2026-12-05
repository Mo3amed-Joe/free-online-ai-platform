import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

const KEY_VERSION_PATTERN = /^[A-Za-z0-9._-]{1,32}$/;

function decodeKey(encoded: string, label: string): Buffer {
  const key = Buffer.from(encoded.trim(), "base64");
  if (key.length !== 32) {
    throw new Error(`${label} must decode to exactly 32 bytes`);
  }
  return key;
}

export interface Keyring {
  activeVersion: string;
  keys: ReadonlyMap<string, Buffer>;
}

/**
 * Builds the keyring from the environment.
 *
 * - SECRETS_KEYRING: comma-separated "version:base64key" entries (all decryptable versions).
 * - SECRETS_ACTIVE_KEY_VERSION: version used for new encryptions (required with SECRETS_KEYRING).
 * - Legacy: SECRETS_MASTER_KEY (+ optional SECRETS_KEY_VERSION, default "v1") is added as a keyring
 *   entry, so existing single-key deployments keep working unchanged.
 */
export function loadKeyring(env: NodeJS.ProcessEnv = process.env): Keyring {
  const keys = new Map<string, Buffer>();

  for (const entry of (env.SECRETS_KEYRING ?? "").split(",")) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const separator = trimmed.indexOf(":");
    const version = separator > 0 ? trimmed.slice(0, separator) : "";
    if (!KEY_VERSION_PATTERN.test(version)) {
      throw new Error("SECRETS_KEYRING entries must be formatted as version:base64key");
    }
    if (keys.has(version)) throw new Error(`SECRETS_KEYRING contains duplicate version ${version}`);
    keys.set(version, decodeKey(trimmed.slice(separator + 1), "SECRETS_KEYRING key"));
  }

  const legacy = env.SECRETS_MASTER_KEY;
  const legacyVersion = env.SECRETS_KEY_VERSION ?? "v1";
  if (legacy) {
    if (!KEY_VERSION_PATTERN.test(legacyVersion)) throw new Error("SECRETS_KEY_VERSION is invalid");
    const legacyKey = decodeKey(legacy, "SECRETS_MASTER_KEY");
    const existing = keys.get(legacyVersion);
    if (existing && !existing.equals(legacyKey)) {
      throw new Error(`SECRETS_MASTER_KEY conflicts with SECRETS_KEYRING version ${legacyVersion}`);
    }
    keys.set(legacyVersion, legacyKey);
  }

  if (keys.size === 0) throw new Error("SECRETS_MASTER_KEY is not configured");

  const activeVersion =
    env.SECRETS_ACTIVE_KEY_VERSION ?? (env.SECRETS_KEYRING ? undefined : legacyVersion);
  if (!activeVersion) {
    throw new Error("SECRETS_ACTIVE_KEY_VERSION is required when SECRETS_KEYRING is used");
  }
  if (!keys.has(activeVersion)) {
    throw new Error(`Active secret key version ${activeVersion} is not present in the keyring`);
  }
  return { activeVersion, keys };
}

export interface EncryptedSecret {
  ciphertext: string;
  iv: string;
  authTag: string;
  keyVersion: string;
}

export function encryptSecret(plaintext: string): EncryptedSecret {
  if (!plaintext || Buffer.byteLength(plaintext, "utf8") > 16384) {
    throw new Error("SECRET_VALUE_INVALID");
  }
  const keyring = loadKeyring();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyring.keys.get(keyring.activeVersion)!, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);

  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
    keyVersion: keyring.activeVersion,
  };
}

export function decryptSecret(secret: EncryptedSecret): string {
  const key = loadKeyring().keys.get(secret.keyVersion);
  if (!key) throw new Error("SECRET_KEY_VERSION_UNAVAILABLE");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(secret.iv, "base64"),
  );

  decipher.setAuthTag(Buffer.from(secret.authTag, "base64"));

  return Buffer.concat([
    decipher.update(Buffer.from(secret.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
