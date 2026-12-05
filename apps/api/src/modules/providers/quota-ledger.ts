import { z } from "zod";
import type { ProviderRequestScope } from "./provider.types";

/**
 * Quota ledger. Counts what this platform sent to each provider connection and enforces limits that the
 * OPERATOR declared. The platform never invents a provider's free quota: with no declared limit nothing is
 * enforced, and the ledger only reports measured usage. Windows are UTC calendar windows, which may differ
 * from the provider's own reset boundary; enforcement is a local guard, not the provider's truth. Concurrent
 * requests can overshoot a limit slightly (check-then-send is not atomic across processes).
 */

export const QUOTA_METRICS = ["REQUESTS", "TOKENS"] as const;
export const QUOTA_PERIODS = ["MINUTE", "DAY", "MONTH"] as const;
export type QuotaMetric = (typeof QUOTA_METRICS)[number];
export type QuotaPeriod = (typeof QUOTA_PERIODS)[number];

export const QuotaLimitInputSchema = z.object({
  metric: z.enum(QUOTA_METRICS),
  period: z.enum(QUOTA_PERIODS),
  limitValue: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  modelKey: z.string().min(1).max(200).optional(),
}).strict();
export const QuotaLimitsPutSchema = z.object({ limits: z.array(QuotaLimitInputSchema).max(24) }).strict().superRefine((value, context) => {
  const seen = new Set<string>();
  value.limits.forEach((limit, index) => {
    const key = `${limit.modelKey ?? "_"}|${limit.metric}|${limit.period}`;
    if (seen.has(key)) context.addIssue({ code: "custom", path: ["limits", index], message: "Duplicate limit" });
    seen.add(key);
  });
});

export interface QuotaLimit { modelScope: string; metric: QuotaMetric; period: QuotaPeriod; limitValue: number }
export interface QuotaBucket { requests: number; tokens: number }

export interface QuotaLedgerRepository {
  listLimits(scope: ProviderRequestScope, providerId: string): Promise<QuotaLimit[]>;
  replaceLimits(scope: ProviderRequestScope, providerId: string, limits: QuotaLimit[]): Promise<void>;
  readBucket(scope: ProviderRequestScope, providerId: string, modelScope: string, period: QuotaPeriod, windowStart: Date): Promise<QuotaBucket>;
  addToBuckets(scope: ProviderRequestScope, providerId: string, entries: Array<{ modelScope: string; period: QuotaPeriod; windowStart: Date }>, delta: QuotaBucket): Promise<void>;
}

export function windowStart(period: QuotaPeriod, now: Date): Date {
  const d = new Date(now.getTime());
  if (period === "MINUTE") d.setUTCSeconds(0, 0);
  else if (period === "DAY") d.setUTCHours(0, 0, 0, 0);
  else { d.setUTCDate(1); d.setUTCHours(0, 0, 0, 0); }
  return d;
}
export function windowEnd(period: QuotaPeriod, start: Date): Date {
  const d = new Date(start.getTime());
  if (period === "MINUTE") d.setUTCMinutes(d.getUTCMinutes() + 1);
  else if (period === "DAY") d.setUTCDate(d.getUTCDate() + 1);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
}

export interface QuotaStatusRow {
  modelKey: string | null; metric: QuotaMetric; period: QuotaPeriod; limitValue: number;
  used: number; remaining: number; windowStart: string; resetsAt: string; source: "USER_DECLARED";
}

export class QuotaLedgerService {
  constructor(private readonly repository: QuotaLedgerRepository, private readonly clock: () => Date = () => new Date()) {}

  /** Throws PROVIDER_QUOTA_EXCEEDED before anything is sent upstream. `estimatedTokens` is only what the caller bounded (max_tokens). */
  async assertWithinLimits(scope: ProviderRequestScope, input: { providerId: string; modelKey: string; estimatedTokens?: number }): Promise<void> {
    const limits = (await this.repository.listLimits(scope, input.providerId)).filter((l) => l.modelScope === "_" || l.modelScope === input.modelKey);
    if (!limits.length) return;
    const now = this.clock();
    for (const limit of limits) {
      const bucket = await this.repository.readBucket(scope, input.providerId, limit.modelScope, limit.period, windowStart(limit.period, now));
      const projected = limit.metric === "REQUESTS" ? bucket.requests + 1 : bucket.tokens + Math.max(0, input.estimatedTokens ?? 0);
      if (projected > limit.limitValue) throw new Error("PROVIDER_QUOTA_EXCEEDED");
    }
  }

  /** Called after every upstream attempt (success or failure counts as a request; tokens only when reported). */
  async record(scope: ProviderRequestScope, input: { providerId: string; modelKey: string; tokens?: number }): Promise<void> {
    const now = this.clock();
    const entries = QUOTA_PERIODS.flatMap((period) => ["_", input.modelKey].map((modelScope) => ({ modelScope, period, windowStart: windowStart(period, now) })));
    await this.repository.addToBuckets(scope, input.providerId, entries, { requests: 1, tokens: Math.max(0, Math.trunc(input.tokens ?? 0)) });
  }

  async status(scope: ProviderRequestScope, providerId: string): Promise<{ limits: QuotaStatusRow[]; usage: Record<QuotaPeriod, QuotaBucket> }> {
    const now = this.clock();
    const limits = await this.repository.listLimits(scope, providerId);
    const rows: QuotaStatusRow[] = [];
    for (const limit of limits) {
      const start = windowStart(limit.period, now);
      const bucket = await this.repository.readBucket(scope, providerId, limit.modelScope, limit.period, start);
      const used = limit.metric === "REQUESTS" ? bucket.requests : bucket.tokens;
      rows.push({ modelKey: limit.modelScope === "_" ? null : limit.modelScope, metric: limit.metric, period: limit.period, limitValue: limit.limitValue, used, remaining: Math.max(0, limit.limitValue - used), windowStart: start.toISOString(), resetsAt: windowEnd(limit.period, start).toISOString(), source: "USER_DECLARED" });
    }
    const usage = {} as Record<QuotaPeriod, QuotaBucket>;
    for (const period of QUOTA_PERIODS) usage[period] = await this.repository.readBucket(scope, providerId, "_", period, windowStart(period, now));
    return { limits: rows, usage };
  }

  async setLimits(scope: ProviderRequestScope, providerId: string, raw: unknown): Promise<void> {
    const parsed = QuotaLimitsPutSchema.parse(raw);
    await this.repository.replaceLimits(scope, providerId, parsed.limits.map((l) => ({ modelScope: l.modelKey ?? "_", metric: l.metric, period: l.period, limitValue: l.limitValue })));
  }
}

export class InMemoryQuotaLedgerRepository implements QuotaLedgerRepository {
  private limits = new Map<string, QuotaLimit[]>();
  private buckets = new Map<string, QuotaBucket>();
  private key = (s: ProviderRequestScope, p: string) => `${s.tenantId}|${p}`;
  async listLimits(scope: ProviderRequestScope, providerId: string) { return [...(this.limits.get(this.key(scope, providerId)) ?? [])]; }
  async replaceLimits(scope: ProviderRequestScope, providerId: string, limits: QuotaLimit[]) { this.limits.set(this.key(scope, providerId), limits.map((l) => ({ ...l }))); }
  async readBucket(scope: ProviderRequestScope, providerId: string, modelScope: string, period: QuotaPeriod, start: Date) { return { ...(this.buckets.get(`${this.key(scope, providerId)}|${modelScope}|${period}|${start.toISOString()}`) ?? { requests: 0, tokens: 0 }) }; }
  async addToBuckets(scope: ProviderRequestScope, providerId: string, entries: Array<{ modelScope: string; period: QuotaPeriod; windowStart: Date }>, delta: QuotaBucket) {
    for (const e of entries) {
      const k = `${this.key(scope, providerId)}|${e.modelScope}|${e.period}|${e.windowStart.toISOString()}`;
      const cur = this.buckets.get(k) ?? { requests: 0, tokens: 0 };
      this.buckets.set(k, { requests: cur.requests + delta.requests, tokens: cur.tokens + delta.tokens });
    }
  }
}
