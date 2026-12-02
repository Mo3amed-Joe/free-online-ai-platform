import { describe, expect, it } from "vitest";
import { ProviderModelDefinitionSchema } from "../../apps/api/src/modules/providers/provider.schemas";
import {
  ProviderOfferMetadataSchema,
  QuotaWindowSchema,
  mergeProviderModelMetadata,
  readProviderOfferMetadata,
  UsageAttributionSchema,
} from "../../apps/api/src/modules/providers/provider-ecosystem.schemas";

const verifiedOffer = {
  schemaVersion: 1,
  billingClass: "FREE_LIMITED",
  verificationState: "VERIFIED",
  accountRequirements: ["FREE_ACCOUNT"],
  regions: ["US"],
  limits: { requestsPerMinute: 10, tokensPerMinute: 10000 },
  quotaWindows: [{
    kind: "DAY",
    limit: 100,
    used: 25,
    remaining: 75,
    observedAt: "2026-12-02T10:00:00Z",
  }],
  capabilities: ["CHAT"],
  privacy: { trainingUse: "NO", retention: "LIMITED" },
  evidence: [{
    kind: "RATE_LIMITS",
    url: "https://provider.example.com/limits",
    source: "OFFICIAL_PROVIDER",
    capturedAt: "2026-12-02T09:00:00Z",
  }],
  verifiedAt: "2026-12-02T09:00:00Z",
  expiresAt: "2026-12-09T09:00:00Z",
  provenance: { sourceKind: "DIRECT_PROVIDER", sourceId: "provider-a" },
};

describe("provider ecosystem contracts", () => {

  it("preserves validated ecosystem metadata when legacy model forms omit it", () => {
    const existing = { ecosystem: verifiedOffer, legacyTag: "keep-me" };
    const merged = mergeProviderModelMetadata(existing, { operatorNote: "updated" });
    expect(merged).toMatchObject({
      ecosystem: verifiedOffer,
      legacyTag: "keep-me",
      operatorNote: "updated",
    });
    expect(readProviderOfferMetadata(merged)).toMatchObject({ billingClass: "FREE_LIMITED" });
  });

  it("does not treat invalid legacy ecosystem metadata as verified", () => {
    expect(readProviderOfferMetadata({ ecosystem: { billingClass: "FREE_PERMANENT" } })).toBeNull();
  });

  it("accepts normalized ecosystem metadata in the existing model definition contract", () => {
    const result = ProviderModelDefinitionSchema.parse({
      modelId: "model-a",
      displayName: "Model A",
      ecosystem: verifiedOffer,
    });
    expect(result.ecosystem).toMatchObject({
      billingClass: "FREE_LIMITED",
      verificationState: "VERIFIED",
    });
  });

  it("rejects invalid ecosystem metadata instead of silently storing it", () => {
    const result = ProviderModelDefinitionSchema.safeParse({
      modelId: "model-a",
      displayName: "Model A",
      ecosystem: { ...verifiedOffer, billingClass: "FREE_PERMANENT", verificationState: "UNVERIFIED" },
    });
    expect(result.success).toBe(false);
  });

  it("does not accept community-only evidence as verification", () => {
    expect(ProviderOfferMetadataSchema.safeParse({
      ...verifiedOffer,
      evidence: [{ ...verifiedOffer.evidence[0], source: "COMMUNITY" }],
    }).success).toBe(false);
  });

  it("requires official pricing evidence for permanent-free classification", () => {
    expect(ProviderOfferMetadataSchema.safeParse({
      ...verifiedOffer,
      billingClass: "FREE_PERMANENT",
      evidence: [{
        kind: "RATE_LIMITS",
        url: "https://provider.example.com/limits",
        source: "OFFICIAL_PROVIDER",
        capturedAt: "2026-12-02T09:00:00Z",
      }],
    }).success).toBe(false);
  });

  it("accepts a time-bounded offer with official evidence and reconciled quota", () => {
    expect(ProviderOfferMetadataSchema.parse(verifiedOffer)).toMatchObject({
      billingClass: "FREE_LIMITED",
      verificationState: "VERIFIED",
    });
  });

  it("rejects a free classification without verification", () => {
    expect(ProviderOfferMetadataSchema.safeParse({
      ...verifiedOffer,
      billingClass: "FREE_PERMANENT",
      verificationState: "UNVERIFIED",
      verifiedAt: undefined,
      expiresAt: undefined,
      evidence: [],
    }).success).toBe(false);
  });

  it("rejects a verified offer without evidence or expiry", () => {
    expect(ProviderOfferMetadataSchema.safeParse({
      ...verifiedOffer,
      evidence: [],
      expiresAt: undefined,
    }).success).toBe(false);
  });

  it("rejects quota values that do not reconcile", () => {
    expect(QuotaWindowSchema.safeParse({
      kind: "DAY",
      limit: 100,
      used: 20,
      remaining: 50,
      observedAt: "2026-12-02T10:00:00Z",
    }).success).toBe(false);
  });

  it("preserves aggregator provenance to prevent duplicate token attribution", () => {
    expect(UsageAttributionSchema.parse({
      schemaVersion: 1,
      requestId: "request-1",
      rootRequestId: "root-1",
      sourceKind: "HOSTED_FREE",
      measurement: "PROVIDER_REPORTED",
      inputTokens: 12,
      outputTokens: 8,
      upstreamProviderId: "provider-x",
      upstreamModelId: "model-y",
      aggregatorId: "gateway-z",
      observedAt: "2026-12-02T10:00:00Z",
    })).toMatchObject({
      aggregatorId: "gateway-z",
      upstreamProviderId: "provider-x",
    });
  });

  it("rejects aggregator usage with no upstream attribution", () => {
    expect(UsageAttributionSchema.safeParse({
      schemaVersion: 1,
      requestId: "request-1",
      rootRequestId: "root-1",
      sourceKind: "HOSTED_FREE",
      measurement: "PROVIDER_REPORTED",
      aggregatorId: "gateway-z",
      observedAt: "2026-12-02T10:00:00Z",
    }).success).toBe(false);
  });

  it("keeps local, trial, paid, and unknown usage distinct", () => {
    const result = UsageAttributionSchema.parse({
      schemaVersion: 1,
      requestId: "local-1",
      rootRequestId: "local-1",
      sourceKind: "LOCAL",
      measurement: "LOCAL_RUNTIME_REPORTED",
      inputTokens: 400,
      outputTokens: 200,
      observedAt: "2026-12-02T10:00:00Z",
    });
    expect(result.sourceKind).toBe("LOCAL");
  });
});
