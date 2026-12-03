import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

const VERSION_PATTERN = /^[A-Za-z0-9._-]{1,32}$/;

interface Keyring {
  activeVersion: string;
  keys: Map<string, Buffer>;
}

function keyring(): Keyring {
  const keys = new Map<string, Buffer>();
  const configured = process.env.SECRETS_MASTER_KEYRING;
  if (configured) {
    let parsed: unknown;
    try { parsed = JSON.parse(configured); } catch { throw new Error("SECRETS_MASTER_KEYRING_INVALID"); }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error("SECRETS_MASTER_KEYRING_INVALID");
    }
    for (const [version, encoded] of Object.entries(parsed)) {
      if (!VERSION_PATTERN.test(version) || typeof encoded !== "string") {
        throw new Error("SECRETS_MASTER_KEYRING_INVALID");
      }
      const key = decodeKey(encoded, "SECRETS_MASTER_KEYRING_INVALID");
      keys.set(version, key);
    }
  }

  const legacyEncoded = process.env.SECRETS_MASTER_KEY;
  const legacyVersion = process.env.SECRETS_KEY_VERSION ?? "v1";
  if (legacyEncoded) {
    if (!VERSION_PATTERN.test(legacyVersion)) throw new Error("SECRETS_KEY_VERSION_INVALID");
    const legacyKey = decodeKey(legacyEncoded, "SECRETS_MASTER_KEY must decode to exactly 32 bytes");
    const existing = keys.get(legacyVersion);
    if (existing && !existing.equals(legacyKey)) throw new Error("SECRETS_MASTER_KEY_VERSION_CONFLICT");
    keys.set(legacyVersion, legacyKey);
  }

  const activeVersion = process.env.SECRETS_ACTIVE_KEY_VERSION ?? process.env.SECRETS_KEY_VERSION ?? "v1";
  if (!VERSION_PATTERN.test(activeVersion) || !keys.has(activeVersion)) {
    throw new Error("SECRETS_ACTIVE_KEY_VERSION_UNAVAILABLE");
  }
  return { activeVersion, keys };
}

function decodeKey(encoded: string, errorCode: string): Buffer {
  if (!/^[A-Za-z0-9+/]{43}=$/.test(encoded)) throw new Error(errorCode);
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32 || key.toString("base64") !== encoded) throw new Error(errorCode);
  return key;
}

function masterKey(version: string): Buffer {
  const resolved = keyring().keys.get(version);
  if (!resolved) throw new Error("SECRETS_DECRYPTION_KEY_VERSION_UNAVAILABLE");
  return resolved;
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
  const ring = keyring();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", ring.keys.get(ring.activeVersion)!, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);

  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
    keyVersion: ring.activeVersion,
  };
}

export function decryptSecret(secret: EncryptedSecret): string {
  if (!secret.keyVersion || !VERSION_PATTERN.test(secret.keyVersion)) {
    throw new Error("SECRET_KEY_VERSION_INVALID");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    masterKey(secret.keyVersion),
    Buffer.from(secret.iv, "base64"),
  );

  decipher.setAuthTag(Buffer.from(secret.authTag, "base64"));

  return Buffer.concat([
    decipher.update(Buffer.from(secret.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export function reencryptSecret(secret: EncryptedSecret): EncryptedSecret {
  const plaintext = decryptSecret(secret);
  return encryptSecret(plaintext);
}
