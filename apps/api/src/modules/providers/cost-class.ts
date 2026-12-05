/** One billing/access class per model. UNKNOWN_COST is never presented as free. */
export const COST_CLASSES = [
  "FREE_VERIFIED", "FREE_LIMITED", "FREE_TRIAL", "PAID", "LOCAL", "SUBSCRIPTION_REQUIRED", "UNKNOWN_COST",
] as const;
export type CostClass = (typeof COST_CLASSES)[number];

export function classifyCost(input: { billingMode: string; freeTierStatus: string; evidenceVerified: boolean; selfHostedAllowed: boolean }): CostClass {
  const { billingMode, freeTierStatus } = input;
  if (billingMode === "SELF_HOSTED") return input.selfHostedAllowed ? "LOCAL" : "UNKNOWN_COST";
  if (billingMode === "FREE") return freeTierStatus === "VERIFIED_FREE" && input.evidenceVerified ? "FREE_VERIFIED" : "UNKNOWN_COST";
  if (billingMode === "FREE_LIMITED" || freeTierStatus === "VERIFIED_LIMITED") return input.evidenceVerified ? "FREE_LIMITED" : "UNKNOWN_COST";
  if (billingMode === "FREE_TRIAL" || freeTierStatus === "TRIAL") return "FREE_TRIAL";
  if (billingMode === "SUBSCRIPTION") return "SUBSCRIPTION_REQUIRED";
  if (["PAY_PER_TOKEN", "PAY_PER_REQUEST", "CREDITS"].includes(billingMode) || freeTierStatus === "PAID") return "PAID";
  return "UNKNOWN_COST";
}
