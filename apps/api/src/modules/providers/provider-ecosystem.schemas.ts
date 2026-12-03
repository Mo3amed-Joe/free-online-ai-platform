import { z } from "zod";

/**
 * Normalized ecosystem metadata. These contracts are stored inside the
 * existing provider/model JSON metadata fields; they do not introduce a
 * parallel provider registry or change the current gateway execution path.
 */
export const BillingClassSchema = z.enum([
  "FREE_PERMANENT",
  "FREE_LIMITED",
  "TRIAL_CREDIT",
  "PAID",
  "SELF_HOSTED",
  "UNKNOWN",
]);

export const VerificationStateSchema = z.enum([
  "VERIFIED",
  "STALE",
  "UNVERIFIED",
  "REVOKED",
]);

export const QuotaLimitsSchema = z.object({
  requestsPerMinute: z.number().int().positive().optional(),
  tokensPerMinute: z.number().int().positive().optional(),
  requestsPerDay: z.number().int().positive().optional(),
  tokensPerDay: z.number().int().positive().optional(),
  requestsPerMonth: z.number().int().positive().optional(),
  tokensPerMonth: z.number().int().positive().optional(),
  concurrentRequests: z.number().int().positive().optional(),
  inputTokensPerMinute: z.number().int().positive().optional(),
  outputTokensPerMinute: z.number().int().positive().optional(),
  perUser: z.object({ requestsPerMinute: z.number().int().positive().optional(), tokensPerMinute: z.number().int().positive().optional(), requestsPerDay: z.number().int().positive().optional(), tokensPerDay: z.number().int().positive().optional(), requestsPerMonth: z.number().int().positive().optional(), tokensPerMonth: z.number().int().positive().optional() }).strict().optional(),
  perAgent: z.object({ requestsPerMinute: z.number().int().positive().optional(), tokensPerMinute: z.number().int().positive().optional(), requestsPerDay: z.number().int().positive().optional(), tokensPerDay: z.number().int().positive().optional(), requestsPerMonth: z.number().int().positive().optional(), tokensPerMonth: z.number().int().positive().optional() }).strict().optional(),
}).strict();

export const QuotaWindowSchema = z.object({
  kind: z.enum(["MINUTE", "HOUR", "DAY", "MONTH", "CUSTOM"]),
  limit: z.number().positive(),
  used: z.number().nonnegative().optional(),
  remaining: z.number().nonnegative().optional(),
  resetAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), "Invalid reset timestamp").optional(),
  timezone: z.string().min(1).max(80).optional(),
  observedAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), "Invalid observation timestamp"),
}).strict().superRefine((value, context) => {
  if (value.used !== undefined && value.used > value.limit) {
    context.addIssue({ code: "custom", path: ["used"], message: "Used quota cannot exceed its limit" });
  }
  if (value.remaining !== undefined && value.remaining > value.limit) {
    context.addIssue({ code: "custom", path: ["remaining"], message: "Remaining quota cannot exceed its limit" });
  }
  if (value.used !== undefined && value.remaining !== undefined &&
      Math.abs(value.limit - value.used - value.remaining) > 0.000001) {
    context.addIssue({ code: "custom", path: ["remaining"], message: "Used and remaining quota must reconcile to the limit" });
  }
});

export const ProviderEvidenceSchema = z.object({
  kind: z.enum(["PRICING", "RATE_LIMITS", "PRIVACY", "MODEL_CATALOG", "TERMS", "REGION"]),
  url: z.string().url().refine((value) => new URL(value).protocol === "https:", "Evidence URL must use HTTPS"),
  source: z.enum(["OFFICIAL_PROVIDER", "OFFICIAL_MODEL_CARD", "OFFICIAL_TERMS", "COMMUNITY"]),
  capturedAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), "Invalid evidence timestamp"),
  note: z.string().max(500).optional(),
}).strict();

export const ProviderOfferMetadataSchema = z.object({
  schemaVersion: z.literal(1),
  billingClass: BillingClassSchema,
  verificationState: VerificationStateSchema,
  accountRequirements: z.array(z.enum([
    "NO_ACCOUNT", "FREE_ACCOUNT", "PHONE_VERIFICATION", "PAYMENT_CARD",
    "TRIAL_CREDIT", "ORGANIZATION_ACCOUNT", "UNKNOWN",
  ])).default([]),
  regions: z.array(z.string().min(2).max(80)).default([]),
  limits: QuotaLimitsSchema.optional(),
  quotaWindows: z.array(QuotaWindowSchema).default([]),
  capabilities: z.array(z.string().min(1).max(80)).default([]),
  privacy: z.object({
    trainingUse: z.enum(["NO", "OPT_IN", "YES", "UNKNOWN"]).default("UNKNOWN"),
    retention: z.enum(["NONE", "LIMITED", "INDEFINITE", "UNKNOWN"]).default("UNKNOWN"),
    processingRegion: z.string().max(80).optional(),
    privacyPolicyUrl: z.string().url().optional(),
  }).strict().default({ trainingUse: "UNKNOWN", retention: "UNKNOWN" }),
  evidence: z.array(ProviderEvidenceSchema).default([]),
  verifiedAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), "Invalid verification timestamp").optional(),
  expiresAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), "Invalid expiry timestamp").optional(),
  provenance: z.object({
    sourceKind: z.enum(["DIRECT_PROVIDER", "AGGREGATOR", "LOCAL_RUNTIME"]),
    sourceId: z.string().min(1).max(160),
    upstreamProviderId: z.string().max(160).optional(),
    upstreamModelId: z.string().max(200).optional(),
    upstreamAccountRef: z.string().max(160).optional(),
  }).strict(),
}).strict().superRefine((value, context) => {
  if (value.verificationState === "VERIFIED" && (!value.verifiedAt || !value.expiresAt || value.evidence.length === 0)) {
    context.addIssue({
      code: "custom",
      path: ["verificationState"],
      message: "Verified offers require verification timestamps and evidence",
    });
  }
  if (value.verifiedAt && value.expiresAt && Date.parse(value.expiresAt) <= Date.parse(value.verifiedAt)) {
    context.addIssue({ code: "custom", path: ["expiresAt"], message: "Expiry must be later than verification" });
  }
  if (value.billingClass === "FREE_PERMANENT" && value.verificationState !== "VERIFIED") {
    context.addIssue({
      code: "custom",
      path: ["billingClass"],
      message: "Unverified offers cannot be classified as permanently free",
    });
  }
  if (value.verificationState === "VERIFIED" &&
      !value.evidence.some((item) => item.source !== "COMMUNITY")) {
    context.addIssue({
      code: "custom",
      path: ["evidence"],
      message: "Verified offers require at least one official source",
    });
  }
  if (value.verificationState === "VERIFIED" &&
      ["FREE_PERMANENT", "FREE_LIMITED", "TRIAL_CREDIT", "PAID"].includes(value.billingClass) &&
      !value.evidence.some((item) =>
        (item.kind === "PRICING" || item.kind === "RATE_LIMITS" || item.kind === "TERMS") &&
        item.source !== "COMMUNITY")) {
    context.addIssue({
      code: "custom",
      path: ["evidence"],
      message: "Verified commercial offers require official pricing, rate-limit, or terms evidence",
    });
  }
  if (value.billingClass === "FREE_PERMANENT" &&
      !value.evidence.some((item) => item.kind === "PRICING" && item.source === "OFFICIAL_PROVIDER")) {
    context.addIssue({
      code: "custom",
      path: ["evidence"],
      message: "Permanent-free classification requires official provider pricing evidence",
    });
  }
  if (value.provenance.sourceKind === "DIRECT_PROVIDER" &&
      (value.provenance.upstreamProviderId || value.provenance.upstreamModelId || value.provenance.upstreamAccountRef)) {
    context.addIssue({
      code: "custom",
      path: ["provenance"],
      message: "Direct provider records cannot declare aggregator upstream references",
    });
  }
});

export const UsageAttributionSchema = z.object({
  schemaVersion: z.literal(1),
  requestId: z.string().min(1).max(200),
  rootRequestId: z.string().min(1).max(200),
  sourceKind: z.enum(["HOSTED_FREE", "LOCAL", "TRIAL_PROMOTIONAL", "PAID", "UNKNOWN"]),
  measurement: z.enum(["PROVIDER_REPORTED", "LOCAL_RUNTIME_REPORTED", "ESTIMATED", "UNAVAILABLE"]),
  inputTokens: z.number().int().nonnegative().optional(),
  outputTokens: z.number().int().nonnegative().optional(),
  reasoningTokens: z.number().int().nonnegative().optional(),
  cachedInputTokens: z.number().int().nonnegative().optional(),
  upstreamProviderId: z.string().max(160).optional(),
  upstreamModelId: z.string().max(200).optional(),
  upstreamRequestId: z.string().max(200).optional(),
  aggregatorId: z.string().max(160).optional(),
  upstreamAttribution: z.enum(["KNOWN", "UNAVAILABLE", "NOT_APPLICABLE"]).default("NOT_APPLICABLE"),
  observedAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), "Invalid usage timestamp"),
}).strict().superRefine((value, context) => {
  if (value.sourceKind === "LOCAL" && value.measurement === "PROVIDER_REPORTED") {
    context.addIssue({ code: "custom", path: ["measurement"], message: "Local inference cannot be provider-reported hosted usage" });
  }
  if (value.sourceKind === "HOSTED_FREE" && value.measurement === "LOCAL_RUNTIME_REPORTED") {
    context.addIssue({ code: "custom", path: ["measurement"], message: "Hosted usage cannot use local-runtime measurement" });
  }
  const hasTokenCount = value.inputTokens !== undefined || value.outputTokens !== undefined ||
    value.reasoningTokens !== undefined || value.cachedInputTokens !== undefined;
  if (value.measurement !== "UNAVAILABLE" && !hasTokenCount) {
    context.addIssue({ code: "custom", path: ["measurement"], message: "Measured or estimated usage requires at least one token count" });
  }
  if (value.measurement === "UNAVAILABLE" && hasTokenCount) {
    context.addIssue({ code: "custom", path: ["measurement"], message: "Unavailable usage cannot include token counts" });
  }
  if (value.aggregatorId && value.upstreamProviderId && value.upstreamAttribution !== "KNOWN") {
    context.addIssue({ code: "custom", path: ["upstreamAttribution"], message: "Known aggregator upstreams must be marked KNOWN" });
  }
  if (value.aggregatorId && !value.upstreamProviderId && value.upstreamAttribution !== "UNAVAILABLE") {
    context.addIssue({ code: "custom", path: ["upstreamAttribution"], message: "Unknown aggregator upstreams must be explicitly marked UNAVAILABLE" });
  }
  if (!value.aggregatorId && value.upstreamAttribution !== "NOT_APPLICABLE") {
    context.addIssue({ code: "custom", path: ["upstreamAttribution"], message: "Upstream attribution status requires an aggregator" });
  }
});

export type ProviderOfferMetadata = z.infer<typeof ProviderOfferMetadataSchema>;
export type UsageAttribution = z.infer<typeof UsageAttributionSchema>;

/**
 * Preserve legacy model metadata when a model form does not yet submit the
 * ecosystem contract. The dedicated ecosystem field is validated separately.
 */
export function mergeProviderModelMetadata(
  existing: unknown,
  metadata: Record<string, unknown>,
  ecosystem?: ProviderOfferMetadata,
): Record<string, unknown> {
  const previous = typeof existing === "object" && existing !== null && !Array.isArray(existing)
    ? existing as Record<string, unknown>
    : {};
  return {
    ...previous,
    ...metadata,
    ...(ecosystem ? { ecosystem } : {}),
  };
}

export function readProviderOfferMetadata(metadata: unknown): ProviderOfferMetadata | null {
  if (typeof metadata !== "object" || metadata === null || Array.isArray(metadata)) return null;
  const candidate = (metadata as Record<string, unknown>).ecosystem;
  const parsed = ProviderOfferMetadataSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

/**
 * Map the richer contract into the legacy execution-policy fields. Stale or
 * unverified hosted offers are deliberately downgraded to UNKNOWN so the
 * existing free-only gateway cannot execute them.
 */
export function toLegacyOfferPolicy(offer: ProviderOfferMetadata): {
  billingMode: "FREE" | "FREE_LIMITED" | "FREE_TRIAL" | "SELF_HOSTED" | "UNKNOWN";
  freeTierStatus: "VERIFIED_FREE" | "VERIFIED_LIMITED" | "TRIAL" | "PAID" | "UNKNOWN";
} {
  if (offer.billingClass === "SELF_HOSTED") {
    return { billingMode: "SELF_HOSTED", freeTierStatus: "UNKNOWN" };
  }
  if (offer.verificationState !== "VERIFIED") {
    return { billingMode: "UNKNOWN", freeTierStatus: "UNKNOWN" };
  }
  switch (offer.billingClass) {
    case "FREE_PERMANENT":
      return { billingMode: "FREE", freeTierStatus: "VERIFIED_FREE" };
    case "FREE_LIMITED":
      return { billingMode: "FREE_LIMITED", freeTierStatus: "VERIFIED_LIMITED" };
    case "TRIAL_CREDIT":
      return { billingMode: "FREE_TRIAL", freeTierStatus: "TRIAL" };
    case "PAID":
      return { billingMode: "UNKNOWN", freeTierStatus: "PAID" };
    case "UNKNOWN":
      return { billingMode: "UNKNOWN", freeTierStatus: "UNKNOWN" };
  }
}


/** Local aggregator processes do not make their remote upstream models self-hosted. */
export const LOCAL_AGGREGATOR_PROVIDER_KEYS = Object.freeze([
  "freellmapi",
  "litellm-local",
  "bifrost-local",
] as const);

export function isLocalAggregatorProviderKey(key: string): boolean {
  return (LOCAL_AGGREGATOR_PROVIDER_KEYS as readonly string[]).includes(key);
}
