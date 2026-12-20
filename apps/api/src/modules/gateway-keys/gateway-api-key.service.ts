import { createHmac, randomBytes } from "node:crypto";
import { withTenantTransaction } from "../../infrastructure/database/transaction";

const KEY_PATTERN = /^fai_([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.([A-Za-z0-9_-]{43})$/i;
const MAX_ACTIVE_KEYS_PER_PROJECT = 20;

export interface ApiKeyPrincipal { tenantId: string; userId: string; projectId: string; keyId: string }

/**
 * Keys are 256-bit random tokens, so a keyed hash is the right tool (a slow password KDF would only
 * add latency to every request). The HMAC key is derived from SECRETS_MASTER_KEY, so a leaked
 * database alone cannot be used to test guesses. Rotating the master key invalidates issued keys.
 */
export function digestGatewayCredential(token: string): string {
  const master = process.env.SECRETS_MASTER_KEY;
  if (!master) throw new Error("SECRETS_MASTER_KEY is not configured");
  return createHmac("sha256", `free-ai:gateway-api-key:v1:${master}`).update(token).digest("hex");
}

/** Splits `fai_<tenantId>.<secret>`; returns null for anything that is not shaped like a key. */
export function splitGatewayCredential(value: string): { tenantId: string; random: string } | null {
  const match = KEY_PATTERN.exec(value.trim());
  return match ? { tenantId: match[1]!.toLowerCase(), random: match[2]! } : null;
}

export class GatewayApiKeyService {
  async create(actor: { tenantId: string; userId: string }, projectId: string, input: { name: string; expiresInDays?: number | undefined }) {
    const name = input.name.trim();
    if (name.length < 1 || name.length > 80) throw new Error("API_KEY_NAME_INVALID");
    if (input.expiresInDays !== undefined && (!Number.isInteger(input.expiresInDays) || input.expiresInDays < 1 || input.expiresInDays > 365)) {
      throw new Error("API_KEY_EXPIRY_INVALID");
    }
    const secret = randomBytes(32).toString("base64url");
    const key = `fai_${actor.tenantId}.${secret}`;
    const expiresAt = input.expiresInDays ? new Date(Date.now() + input.expiresInDays * 86_400_000) : null;
    const row = await withTenantTransaction({ tenantId: actor.tenantId, projectId }, async (tx) => {
      const active = await tx.gatewayApiKey.count({
        where: { tenantId: actor.tenantId, projectId, revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      });
      if (active >= MAX_ACTIVE_KEYS_PER_PROJECT) throw new Error("API_KEY_LIMIT_REACHED");
      return tx.gatewayApiKey.create({
        data: { tenantId: actor.tenantId, projectId, userId: actor.userId, name, keyPrefix: secret.slice(0, 6), keyHash: digestGatewayCredential(secret), expiresAt },
        select: { id: true, name: true, keyPrefix: true, expiresAt: true, createdAt: true },
      });
    });
    // The full key is returned only here and can never be read again.
    return { ...row, key };
  }

  async list(actor: { tenantId: string }, projectId: string) {
    return withTenantTransaction({ tenantId: actor.tenantId, projectId }, (tx) => tx.gatewayApiKey.findMany({
      where: { tenantId: actor.tenantId, projectId },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, keyPrefix: true, expiresAt: true, revokedAt: true, lastUsedAt: true, createdAt: true },
    }));
  }

  async revoke(actor: { tenantId: string }, projectId: string, id: string) {
    const result = await withTenantTransaction({ tenantId: actor.tenantId, projectId }, (tx) => tx.gatewayApiKey.updateMany({
      where: { id, tenantId: actor.tenantId, projectId, revokedAt: null },
      data: { revokedAt: new Date() },
    }));
    if (result.count === 0) throw new Error("API_KEY_NOT_FOUND");
  }

  /** Resolves a presented key to its principal, or null if unknown, revoked or expired. */
  async authenticate(presented: string): Promise<ApiKeyPrincipal | null> {
    const parsed = splitGatewayCredential(presented);
    if (!parsed) return null;
    const hash = digestGatewayCredential(parsed.random);
    const row = await withTenantTransaction({ tenantId: parsed.tenantId }, (tx) => tx.gatewayApiKey.findUnique({
      where: { keyHash: hash },
      select: { id: true, tenantId: true, projectId: true, userId: true, revokedAt: true, expiresAt: true, lastUsedAt: true },
    }));
    if (!row || row.tenantId !== parsed.tenantId || row.revokedAt) return null;
    if (row.expiresAt && row.expiresAt.getTime() <= Date.now()) return null;
    if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
      // Best effort; a failed touch must not fail the request.
      void withTenantTransaction({ tenantId: row.tenantId }, (tx) => tx.gatewayApiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } })).catch(() => undefined);
    }
    return { tenantId: row.tenantId, userId: row.userId, projectId: row.projectId, keyId: row.id };
  }
}
