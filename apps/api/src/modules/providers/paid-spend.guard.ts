import { withTenantTransaction } from "../../infrastructure/database/transaction";
import type { ProviderRequestScope } from "./provider.types";

export interface PaidSpendGuard {
  /** Throws a PAID_* error unless the call may proceed; returns a function that releases the reservation. */
  reserve(scope: ProviderRequestScope, worstCaseCostUsd: number): Promise<() => void>;
}

/** Default guard: paid calls are refused. */
export class DenyPaidSpendGuard implements PaidSpendGuard {
  async reserve(): Promise<() => void> { throw new Error("PAID_MODELS_NOT_AUTHORIZED"); }
}

/**
 * Enforces the platform paid-spending policy:
 *  paid models enabled AND spending authorized AND a monthly limit is set AND
 *  month-to-date spend + in-flight reservations + this call's worst case <= limit.
 * In-flight reservations are tracked in memory (single API process under the CLI supervisor).
 */
export class PrismaPaidSpendGuard implements PaidSpendGuard {
  private readonly inFlight = new Map<string, number>();

  async reserve(scope: ProviderRequestScope, worstCaseCostUsd: number): Promise<() => void> {
    const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    const { policy, spent } = await withTenantTransaction(scope, async (tx) => {
      const policy = await tx.globalModelPolicy.findUnique({ where: { id: 1 } });
      const sum = await tx.providerUsage.aggregate({
        _sum: { cost: true },
        where: { tenantId: scope.tenantId, createdAt: { gte: monthStart } },
      });
      return { policy, spent: Number(sum._sum.cost ?? 0) };
    });
    if (!policy?.paidModelsEnabled) throw new Error("PAID_MODELS_DISABLED");
    if (!policy.paidSpendingAuthorized) throw new Error("PAID_SPENDING_NOT_AUTHORIZED");
    if (policy.monthlyCostLimit === null) throw new Error("PAID_MONTHLY_LIMIT_REQUIRED");
    const limit = Number(policy.monthlyCostLimit);
    const reserved = this.inFlight.get(scope.tenantId) ?? 0;
    if (!(limit > 0) || spent + reserved + worstCaseCostUsd > limit) throw new Error("PAID_MONTHLY_LIMIT_EXCEEDED");
    this.inFlight.set(scope.tenantId, reserved + worstCaseCostUsd);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.inFlight.set(scope.tenantId, Math.max(0, (this.inFlight.get(scope.tenantId) ?? 0) - worstCaseCostUsd));
    };
  }
}
