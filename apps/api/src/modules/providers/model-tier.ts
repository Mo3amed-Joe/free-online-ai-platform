/**
 * Strict separation of the two sections of the platform:
 *  - FREE: self-hosted, or FREE + VERIFIED_FREE.
 *  - PAID: pay-per-token with an explicit PAID classification (prices are required
 *          so that spend can be metered and capped).
 * Everything else (limited, trial, credits, subscription, unknown) is BLOCKED in both
 * sections, so it can never be routed by accident.
 */
export type ModelTier = "FREE" | "PAID" | "BLOCKED";
export type RequestedTier = "FREE" | "PAID";

export function modelTier(model: { billingMode?: string | undefined; freeTierStatus?: string | undefined }): ModelTier {
  if (model.billingMode === "SELF_HOSTED") return "FREE";
  if (model.billingMode === "FREE" && model.freeTierStatus === "VERIFIED_FREE") return "FREE";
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
