import { createHash } from "node:crypto";
import { withTenantTransaction } from "../../infrastructure/database/transaction";
import type { ProviderRequestScope } from "./provider.types";

export interface ProviderQuotaLimits {
  requestsPerMinute?: number;
  tokensPerMinute?: number;
  requestsPerDay?: number;
  tokensPerDay?: number;
  requestsPerMonth?: number;
  tokensPerMonth?: number;
}

export interface QuotaReservationInput {
  scope: ProviderRequestScope;
  providerId: string;
  providerModelId: string;
  credentialReference: string;
  requestId: string;
  estimatedTokens: number;
  limits?: ProviderQuotaLimits;
  providerLimits?: ProviderQuotaLimits;
  perUserLimits?: ProviderQuotaLimits;
  perAgentLimits?: ProviderQuotaLimits;
}

type WindowDefinition = {
  kind: "MINUTE" | "DAY" | "MONTH";
  start: Date;
  end: Date;
  requestLimit: number | null;
  tokenLimit: bigint | null;
};

/**
 * Persistent local accounting for limited-free model offers.
 * Provider-native quota snapshots remain separate: local counters are not
 * represented as provider-confirmed usage.
 */
export class PrismaProviderQuotaLedger {
  async reserve(input: QuotaReservationInput): Promise<{ reservationId: string }> {
    if (!input.credentialReference) throw new Error("PROVIDER_CREDENTIAL_SCOPE_REQUIRED");
    if (!Number.isSafeInteger(input.estimatedTokens) || input.estimatedTokens < 0) {
      throw new Error("INVALID_QUOTA_RESERVATION_ESTIMATE");
    }
    const fingerprint = createHash("sha256").update(input.credentialReference).digest("hex");
    const now = new Date();
    const modelWindows = input.limits
      ? buildWindows(input.limits, now).map((window) => ({ ...window, scopeKey: `model:${input.providerModelId}`, providerModelId: input.providerModelId }))
      : [];
    const providerWindows = input.providerLimits
      ? buildWindows(input.providerLimits, now).map((window) => ({ ...window, scopeKey: "provider", providerModelId: null }))
      : [];
    if (input.perUserLimits && !input.scope.userId) throw new Error("QUOTA_USER_SCOPE_REQUIRED");
    if (input.perAgentLimits && !input.scope.agentId) throw new Error("QUOTA_AGENT_SCOPE_REQUIRED");
    const userWindows = input.perUserLimits
      ? buildWindows(input.perUserLimits, now).map((window) => ({ ...window, scopeKey: "user:" + input.scope.userId, providerModelId: input.providerModelId }))
      : [];
    const agentWindows = input.perAgentLimits
      ? buildWindows(input.perAgentLimits, now).map((window) => ({ ...window, scopeKey: "agent:" + input.scope.agentId, providerModelId: input.providerModelId }))
      : [];
    const windows = [...providerWindows, ...modelWindows, ...userWindows, ...agentWindows];
    if (windows.length === 0) throw new Error("PROVIDER_QUOTA_LIMITS_UNAVAILABLE");
    const idempotencyKey = createHash("sha256")
      .update([input.providerId, input.providerModelId, input.requestId].join(":"))
      .digest("hex");

    return withTenantTransaction(input.scope, async (tx) => {
      const now = new Date();
      const expired = await tx.providerQuotaReservation.findMany({
        where: {
          tenantId: input.scope.tenantId,
          projectId: input.scope.projectId,
          status: "RESERVED",
          expiresAt: { lt: now },
        },
        select: { id: true, windowIds: true, reservedInputTokens: true, reservedOutputTokens: true },
        take: 100,
      });
      for (const stale of expired) {
        const claimed = await tx.providerQuotaReservation.updateMany({
          where: { id: stale.id, tenantId: input.scope.tenantId, projectId: input.scope.projectId, status: "RESERVED", expiresAt: { lt: now } },
          data: { status: "EXPIRED", settledAt: now },
        });
        if (claimed.count !== 1) continue;
        for (const windowId of stale.windowIds) {
          await tx.$executeRaw`UPDATE "provider_quota_windows"
            SET "requestsReserved" = GREATEST("requestsReserved" - 1, 0),
                "tokensReserved" = GREATEST("tokensReserved" - ${BigInt(stale.reservedInputTokens + stale.reservedOutputTokens)}, 0),
                "updatedAt" = NOW()
            WHERE "id" = ${windowId}`;
        }
      }
      const existing = await tx.providerQuotaReservation.findFirst({
        where: { tenantId: input.scope.tenantId, idempotencyKey },
        select: { id: true, status: true },
      });
      if (existing) {
        if (existing.status === "RESERVED") throw new Error("QUOTA_REQUEST_ALREADY_IN_PROGRESS");
        throw new Error("QUOTA_REQUEST_ALREADY_PROCESSED");
      }

      const reservation = await tx.providerQuotaReservation.create({
        data: {
          tenantId: input.scope.tenantId,
          projectId: input.scope.projectId,
          providerId: input.providerId,
          providerModelId: input.providerModelId,
          credentialScopeHash: fingerprint,
          requestId: input.requestId,
          ...(input.scope.userId ? { requestingUserId: input.scope.userId } : {}),
          ...(input.scope.agentId ? { agentId: input.scope.agentId } : {}),
          idempotencyKey,
          reservedInputTokens: 0,
          reservedOutputTokens: input.estimatedTokens,
          expiresAt: new Date(Date.now() + 10 * 60_000),
        },
        select: { id: true },
      });

      const windowIds: string[] = [];
      for (const window of windows) {
        const row = await tx.providerQuotaWindow.upsert({
          where: {
            tenantId_projectId_providerId_credentialScopeHash_scopeKey_windowKind_windowStart: {
              tenantId: input.scope.tenantId,
              projectId: input.scope.projectId,
              providerId: input.providerId,
              credentialScopeHash: fingerprint,
              scopeKey: window.scopeKey,
              windowKind: window.kind,
              windowStart: window.start,
            },
          },
          create: {
            tenantId: input.scope.tenantId,
            projectId: input.scope.projectId,
            providerId: input.providerId,
            providerModelId: window.providerModelId,
            credentialScopeHash: fingerprint,
            scopeKey: window.scopeKey,
            windowKind: window.kind,
            windowStart: window.start,
            windowEnd: window.end,
            source: window.scopeKey === "provider" ? "PROVIDER_METADATA" : window.scopeKey.startsWith("user:") ? "MODEL_OFFER_USER_POLICY" : window.scopeKey.startsWith("agent:") ? "MODEL_OFFER_AGENT_POLICY" : "MODEL_OFFER_METADATA",
            requestLimit: window.requestLimit,
            tokenLimit: window.tokenLimit,
          },
          update: {
            windowEnd: window.end,
            requestLimit: window.requestLimit,
            tokenLimit: window.tokenLimit,
          },
          select: { id: true },
        });

        const changed = await tx.$executeRaw`UPDATE "provider_quota_windows"
          SET "requestsReserved" = "requestsReserved" + 1,
              "tokensReserved" = "tokensReserved" + ${BigInt(input.estimatedTokens)},
              "updatedAt" = NOW()
          WHERE "id" = ${row.id}
            AND ("requestLimit" IS NULL OR "requestsConsumed" + "requestsReserved" + 1 <= "requestLimit")
            AND ("tokenLimit" IS NULL OR "tokensConsumed" + "tokensReserved" + ${BigInt(input.estimatedTokens)} <= "tokenLimit")`;
        if (changed !== 1) throw new Error("PROVIDER_QUOTA_EXHAUSTED");
        windowIds.push(row.id);
      }

      await tx.providerQuotaReservation.update({
        where: { id: reservation.id },
        data: { windowIds },
      });
      return { reservationId: reservation.id };
    });
  }

  async settle(input: {
    scope: ProviderRequestScope;
    reservationId: string;
    actualTokens: number;
    measurement?: "PROVIDER_REPORTED" | "ESTIMATED";
  }): Promise<void> {
    if (!Number.isSafeInteger(input.actualTokens) || input.actualTokens < 0) {
      throw new Error("INVALID_QUOTA_SETTLEMENT");
    }
    await withTenantTransaction(input.scope, async (tx) => {
      const reservation = await tx.providerQuotaReservation.findFirst({
        where: { id: input.reservationId, tenantId: input.scope.tenantId, projectId: input.scope.projectId },
      });
      if (!reservation) throw new Error("QUOTA_RESERVATION_NOT_FOUND");
      if (reservation.status === "SETTLED") return;
      if (reservation.status !== "RESERVED") throw new Error("QUOTA_RESERVATION_NOT_ACTIVE");
      const claimed = await tx.providerQuotaReservation.updateMany({
        where: { id: reservation.id, tenantId: input.scope.tenantId, projectId: input.scope.projectId, status: "RESERVED" },
        data: {
          status: "SETTLED",
          actualInputTokens: 0,
          actualOutputTokens: input.actualTokens,
          usageMeasurement: input.measurement ?? "PROVIDER_REPORTED",
          settledAt: new Date(),
        },
      });
      if (claimed.count !== 1) {
        const current = await tx.providerQuotaReservation.findUnique({ where: { id: reservation.id }, select: { status: true } });
        if (current?.status === "SETTLED") return;
        throw new Error("QUOTA_RESERVATION_NOT_ACTIVE");
      }

      for (const windowId of reservation.windowIds) {
        await tx.$executeRaw`UPDATE "provider_quota_windows"
          SET "requestsReserved" = GREATEST("requestsReserved" - 1, 0),
              "tokensReserved" = GREATEST("tokensReserved" - ${BigInt(reservation.reservedInputTokens + reservation.reservedOutputTokens)}, 0),
              "requestsConsumed" = "requestsConsumed" + 1,
              "tokensConsumed" = "tokensConsumed" + ${BigInt(input.actualTokens)},
              "updatedAt" = NOW()
          WHERE "id" = ${windowId}`;
      }

    });
  }

  async release(input: { scope: ProviderRequestScope; reservationId: string }): Promise<void> {
    await withTenantTransaction(input.scope, async (tx) => {
      const reservation = await tx.providerQuotaReservation.findFirst({
        where: { id: input.reservationId, tenantId: input.scope.tenantId, projectId: input.scope.projectId },
      });
      if (!reservation || reservation.status !== "RESERVED") return;
      const claimed = await tx.providerQuotaReservation.updateMany({
        where: { id: reservation.id, tenantId: input.scope.tenantId, projectId: input.scope.projectId, status: "RESERVED" },
        data: { status: "RELEASED", settledAt: new Date() },
      });
      if (claimed.count !== 1) return;
      for (const windowId of reservation.windowIds) {
        await tx.$executeRaw`UPDATE "provider_quota_windows"
          SET "requestsReserved" = GREATEST("requestsReserved" - 1, 0),
              "tokensReserved" = GREATEST("tokensReserved" - ${BigInt(reservation.reservedInputTokens + reservation.reservedOutputTokens)}, 0),
              "updatedAt" = NOW()
          WHERE "id" = ${windowId}`;
      }

    });
  }
}

function buildWindows(limits: ProviderQuotaLimits, now: Date): WindowDefinition[] {
  const definitions: WindowDefinition[] = [];
  const minuteStart = new Date(now);
  minuteStart.setUTCSeconds(0, 0);
  if (limits.requestsPerMinute !== undefined || limits.tokensPerMinute !== undefined) {
    definitions.push({
      kind: "MINUTE", start: minuteStart, end: new Date(minuteStart.getTime() + 60_000),
      requestLimit: limits.requestsPerMinute ?? null,
      tokenLimit: limits.tokensPerMinute === undefined ? null : BigInt(limits.tokensPerMinute),
    });
  }
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (limits.requestsPerDay !== undefined || limits.tokensPerDay !== undefined) {
    definitions.push({
      kind: "DAY", start: dayStart, end: new Date(dayStart.getTime() + 86_400_000),
      requestLimit: limits.requestsPerDay ?? null,
      tokenLimit: limits.tokensPerDay === undefined ? null : BigInt(limits.tokensPerDay),
    });
  }
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  if (limits.requestsPerMonth !== undefined || limits.tokensPerMonth !== undefined) {
    definitions.push({
      kind: "MONTH", start: monthStart,
      end: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
      requestLimit: limits.requestsPerMonth ?? null,
      tokenLimit: limits.tokensPerMonth === undefined ? null : BigInt(limits.tokensPerMonth),
    });
  }
  for (const value of Object.values(limits)) {
    if (value !== undefined && (!Number.isSafeInteger(value) || value <= 0)) {
      throw new Error("INVALID_PROVIDER_QUOTA_LIMIT");
    }
  }
  return definitions;
}
