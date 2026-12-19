/**
 * Strict separation of the two sections of the platform:
 *  - FREE: self-hosted, or FREE + VERIFIED_FREE.
 *  - PAID: pay-per-token with an explicit PAID classification (prices are required
 *          so that spend can be metered and capped).
 * FREE also holds FREE_LIMITED offers, which the gateway runs only under an enforced quota.
 * Everything else (trial, credits, subscription, unknown) is BLOCKED in both
 * sections, so it can never be routed by accident.
 */
export type ModelTier = "FREE" | "PAID" | "BLOCKED";
export type RequestedTier = "FREE" | "PAID";

export const QUOTA_KEYS = ["requestsPerMinute", "requestsPerDay", "requestsPerMonth", "tokensPerDay", "tokensPerMonth"] as const;
export type FreeQuotaPolicy = Partial<Record<(typeof QUOTA_KEYS)[number], number>>;

/** A free offer that is free only up to a documented limit. It runs only while that limit is enforced. */
export function isQuotaLimited(model: { billingMode?: string | undefined; freeTierStatus?: string | undefined }): boolean {
  return model.billingMode === "FREE_LIMITED" && model.freeTierStatus === "VERIFIED_LIMITED";
}

/** Reads `rateLimits.quota`; returns null unless at least one limit is a positive integer and none is invalid. */
export function parseQuotaPolicy(rateLimits: unknown): FreeQuotaPolicy | null {
  if (typeof rateLimits !== "object" || rateLimits === null || Array.isArray(rateLimits)) return null;
  const quota = (rateLimits as Record<string, unknown>).quota;
  if (typeof quota !== "object" || quota === null || Array.isArray(quota)) return null;
  const policy: FreeQuotaPolicy = {};
  for (const [key, value] of Object.entries(quota as Record<string, unknown>)) {
    if (!(QUOTA_KEYS as readonly string[]).includes(key)) return null;
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) return null;
    policy[key as (typeof QUOTA_KEYS)[number]] = value;
  }
  return Object.keys(policy).length > 0 ? policy : null;
}

export function modelTier(model: { billingMode?: string | undefined; freeTierStatus?: string | undefined }): ModelTier {
  if (model.billingMode === "SELF_HOSTED") return "FREE";
  if (model.billingMode === "FREE" && model.freeTierStatus === "VERIFIED_FREE") return "FREE";
  if (isQuotaLimited(model)) return "FREE";
  if (model.billingMode === "PAY_PER_TOKEN" && model.freeTierStatus === "PAID") return "PAID";
  return "BLOCKED";
}

/** Worst-case cost in USD of one call: one token per prompt character, full output allowance. */
export function worstCaseCostUsd(input: {
  promptCharacters: number;
  maxOutputTokens: number;
  inputPricePerMillion: number;
  outputPricePerMillion: number;
}): number {
  return (input.promptCharacters * input.inputPricePerMillion + input.maxOutputTokens * input.outputPricePerMillion) / 1_000_000;
}

export function actualCostUsd(
  usage: { inputTokens?: number | undefined; outputTokens?: number | undefined } | undefined,
  prices: { inputPricePerMillion: number; outputPricePerMillion: number },
): number | null {
  if (!usage || usage.inputTokens === undefined || usage.outputTokens === undefined) return null;
  return (usage.inputTokens * prices.inputPricePerMillion + usage.outputTokens * prices.outputPricePerMillion) / 1_000_000;
}
