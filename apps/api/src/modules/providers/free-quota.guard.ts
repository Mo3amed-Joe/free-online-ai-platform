import { withTenantTransaction } from "../../infrastructure/database/transaction";
import type { FreeQuotaPolicy } from "./model-tier";
import type { ProviderRequestScope } from "./provider.types";

export interface FreeQuotaTarget {
  providerId: string;
  /** Database id of the provider model (usage rows are keyed by it). */
  modelRowId: string;
  policy: FreeQuotaPolicy;
  estimatedTokens: number;
}

export interface FreeQuotaGuard {
  /** Throws FREE_QUOTA_EXCEEDED unless the call fits every limit; returns a function that releases the reservation. */
  reserve(scope: ProviderRequestScope, target: FreeQuotaTarget): Promise<() => void>;
}

/** Default guard: limited-free models are refused because nothing enforces their limit. */
export class DenyFreeQuotaGuard implements FreeQuotaGuard {
  async reserve(): Promise<() => void> { throw new Error("FREE_QUOTA_NOT_ENFORCEABLE"); }
}

/**
 * Counts every recorded call of the model (failed ones too, as providers count them) in
 * the minute, UTC-day and UTC-month windows, plus calls still in flight in this process.
 * Calls whose usage has no token numbers are charged at the request's estimated tokens.
 */
export class PrismaFreeQuotaGuard implements FreeQuotaGuard {
  private readonly inFlight = new Map<string, { requests: number; tokens: number }>();

  async reserve(scope: ProviderRequestScope, target: FreeQuotaTarget): Promise<() => void> {
    const now = new Date();
    const windows = {
      minute: new Date(now.getTime() - 60_000),
      day: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())),
      month: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
    };
    const { policy } = target;
    const needed = {
      minute: policy.requestsPerMinute !== undefined,
      day: policy.requestsPerDay !== undefined || policy.tokensPerDay !== undefined,
      month: policy.requestsPerMonth !== undefined || policy.tokensPerMonth !== undefined,
    };
    const key = `${scope.tenantId}:${target.modelRowId}`;
    const usage = await withTenantTransaction(scope, async (tx) => {
      const read = async (since: Date) => {
        const where = { tenantId: scope.tenantId, providerId: target.providerId, providerModelId: target.modelRowId, createdAt: { gte: since } };
        const [total, sums, unknown] = await Promise.all([
          tx.providerUsage.count({ where }),
          tx.providerUsage.aggregate({ _sum: { inputTokens: true, outputTokens: true }, where }),
          tx.providerUsage.count({ where: { ...where, OR: [{ inputTokens: null }, { outputTokens: null }] } }),
        ]);
        return {
          requests: total,
          tokens: (sums._sum.inputTokens ?? 0) + (sums._sum.outputTokens ?? 0) + unknown * target.estimatedTokens,
        };
      };
      return {
        minute: needed.minute ? await read(windows.minute) : { requests: 0, tokens: 0 },
        day: needed.day ? await read(windows.day) : { requests: 0, tokens: 0 },
        month: needed.month ? await read(windows.month) : { requests: 0, tokens: 0 },
      };
    });
    const pending = this.inFlight.get(key) ?? { requests: 0, tokens: 0 };
    const over = (used: { requests: number; tokens: number }, requestLimit?: number, tokenLimit?: number) =>
      (requestLimit !== undefined && used.requests + pending.requests + 1 > requestLimit) ||
      (tokenLimit !== undefined && used.tokens + pending.tokens + target.estimatedTokens > tokenLimit);
    if (over(usage.minute, policy.requestsPerMinute) ||
        over(usage.day, policy.requestsPerDay, policy.tokensPerDay) ||
        over(usage.month, policy.requestsPerMonth, policy.tokensPerMonth)) {
      throw new Error("FREE_QUOTA_EXCEEDED");
    }
    this.inFlight.set(key, { requests: pending.requests + 1, tokens: pending.tokens + target.estimatedTokens });
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const current = this.inFlight.get(key) ?? { requests: 0, tokens: 0 };
      this.inFlight.set(key, {
        requests: Math.max(0, current.requests - 1),
        tokens: Math.max(0, current.tokens - target.estimatedTokens),
      });
    };
  }
}
