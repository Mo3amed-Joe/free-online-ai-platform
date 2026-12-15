import { z } from "zod";

export const IntegrationTypeSchema = z.enum([
  "SKILL",
  "MCP_SERVER",
  "CLI_TOOL",
  "TOOL_CATALOG",
  "DESKTOP_CONNECTOR",
  "REVIEW_CONNECTOR",
  "CONTEXT_ADAPTER",
  "AGENT_CLIENT",
  "RESEARCH_CONNECTOR",
  "DESIGN_ASSET",
  "WORKFLOW_TEMPLATE",
]);

export const IntegrationLifecycleStateSchema = z.enum([
  "DISCOVERED",
  "SOURCE_REVIEW",
  "SECURITY_REVIEW",
  "LICENSE_REVIEW",
  "COMPATIBILITY_REVIEW",
  "APPROVED",
  "STAGED",
  "INSTALLED",
  "CONFIGURED",
  "VERIFIED",
  "ENABLED",
  "DEGRADED",
  "DISABLED",
  "BLOCKED",
  "QUARANTINED",
  "REJECTED",
  "REMOVED",
]);

export const IntegrationRiskTierSchema = z.enum([
  "R0_STATIC_READ",
  "R1_PROJECT_READ",
  "R2_PROJECT_WRITE",
  "R3_LOCAL_PROCESS",
  "R4_NETWORK",
  "R5_SENSITIVE",
]);

const Sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);
const ImmutableCommitSchema = z.string().regex(/^[a-f0-9]{40,64}$/);

export const IntegrationManifestSchema = z.object({
  schemaVersion: z.literal(1),
  integrationId: z.string().min(3).max(160).regex(/^[a-z0-9][a-z0-9._/-]*$/),
  displayName: z.string().trim().min(2).max(160),
  integrationType: IntegrationTypeSchema,
  publisher: z.string().trim().min(1).max(160),
  version: z.string().regex(/^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/),
  source: z.object({
    repositoryUrl: z.string().url().max(500).refine((value) => {
      const url = new URL(value);
      const segments = url.pathname.split("/").filter(Boolean);
      return url.protocol === "https:" && url.hostname === "github.com" && url.username === "" && url.password === "" && !url.search && !url.hash && segments.length === 2 && segments.every((segment) => /^[A-Za-z0-9_.-]+$/.test(segment));
    }, "SOURCE_REPOSITORY_MUST_BE_CANONICAL_HTTPS_GITHUB_URL"),
    commitSha: ImmutableCommitSchema,
    releaseTag: z.string().max(160).optional(),
    archiveSha256: Sha256Schema.optional(),
  }).strict(),
  license: z.object({
    spdxId: z.string().min(1).max(80),
    licenseUrl: z.string().url().max(500).optional(),
    reviewedAt: z.string().datetime().optional(),
    evidenceRef: z.string().max(500).optional(),
  }).strict(),
  supportedPlatforms: z.array(z.enum(["linux", "darwin", "win32"])).min(1).max(3),
  runtimeRequirements: z.object({
    node: z.string().max(100).optional(),
    python: z.string().max(100).optional(),
    mcpProtocol: z.string().max(100).optional(),
    bun: z.string().max(100).optional(),
    ffmpeg: z.string().max(100).optional(),
    blender: z.string().max(100).optional(),
  }).strict(),
  dependencies: z.array(z.object({
    name: z.string().trim().min(1).max(160),
    kind: z.enum(["EXECUTABLE", "APPLICATION", "SERVICE", "API"]),
    versionRange: z.string().max(120).optional(),
    required: z.boolean(),
    provisioning: z.enum(["USER_MANAGED", "RUNTIME_MANAGED", "OPTIONAL"]),
    costClass: z.enum(["FREE", "PAID_OR_UNKNOWN", "USER_OWNED"]),
  }).strict()).max(50).default([]),
  capabilities: z.array(z.object({
    id: z.string().min(2).max(120).regex(/^[a-z0-9][a-z0-9._-]*$/),
    description: z.string().min(1).max(2000),
    riskTier: IntegrationRiskTierSchema,
    inputSchema: z.record(z.string(), z.unknown()),
    outputSchema: z.record(z.string(), z.unknown()),
    requiresApproval: z.boolean(),
    networkDestinations: z.array(z.string().regex(/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(?::[0-9]{1,5})?$/i)).max(50),
  }).strict()).max(100),
  executableEntrypoints: z.array(z.object({
    key: z.string().min(1).max(64).regex(/^[a-z][a-z0-9_-]*$/),
    executableDigest: Sha256Schema,
    argumentSchema: z.record(z.string(), z.unknown()),
  }).strict()).max(50),
  resourceLimits: z.object({
    cpuMillis: z.number().int().min(50).max(32000),
    memoryBytes: z.number().int().min(16 * 1024 * 1024).max(64 * 1024 * 1024 * 1024),
    diskBytes: z.number().int().min(1024 * 1024).max(1024 * 1024 * 1024 * 1024),
    processCount: z.number().int().min(1).max(256),
    wallClockMs: z.number().int().min(1000).max(60 * 60 * 1000),
    maxOutputBytes: z.number().int().min(1024).max(100 * 1024 * 1024),
  }).strict(),
  dataHandling: z.object({
    dataClasses: z.array(z.string().min(1).max(80)).max(50),
    retention: z.string().min(1).max(500),
    telemetry: z.enum(["NONE", "LOCAL_ONLY", "EXTERNAL"]),
    externalDestinations: z.array(z.string().regex(/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(?::[0-9]{1,5})?$/i)).max(50),
  }).strict(),
}).strict().superRefine((manifest, context) => {
  const capabilityIds = new Set<string>();
  for (const [index, capability] of manifest.capabilities.entries()) {
    if (capabilityIds.has(capability.id)) {
      context.addIssue({ code: "custom", path: ["capabilities", index, "id"], message: "INTEGRATION_CAPABILITY_ID_DUPLICATE" });
    }
    capabilityIds.add(capability.id);
    if (capability.riskTier === "R0_STATIC_READ" && capability.networkDestinations.length > 0) {
      context.addIssue({ code: "custom", path: ["capabilities", index, "networkDestinations"], message: "STATIC_READ_CAPABILITY_MUST_NOT_HAVE_NETWORK_ACCESS" });
    }
    if (capability.riskTier !== "R4_NETWORK" && capability.riskTier !== "R5_SENSITIVE" && capability.networkDestinations.length > 0) {
      context.addIssue({ code: "custom", path: ["capabilities", index, "networkDestinations"], message: "NETWORK_DESTINATIONS_REQUIRE_NETWORK_OR_SENSITIVE_RISK_TIER" });
    }
    if (capability.riskTier === "R4_NETWORK" && capability.networkDestinations.length === 0) {
      context.addIssue({ code: "custom", path: ["capabilities", index, "networkDestinations"], message: "NETWORK_CAPABILITY_REQUIRES_EXPLICIT_DESTINATIONS" });
    }
    if (["R3_LOCAL_PROCESS", "R4_NETWORK", "R5_SENSITIVE"].includes(capability.riskTier) && !capability.requiresApproval) {
      context.addIssue({ code: "custom", path: ["capabilities", index, "requiresApproval"], message: "PROCESS_NETWORK_AND_SENSITIVE_CAPABILITIES_REQUIRE_HUMAN_APPROVAL" });
    }
  }
  if (manifest.integrationType === "CLI_TOOL" && manifest.executableEntrypoints.length === 0) {
    context.addIssue({ code: "custom", path: ["executableEntrypoints"], message: "CLI_TOOL_REQUIRES_PINNED_EXECUTABLE_ENTRYPOINT" });
  }
  if (["SKILL", "DESIGN_ASSET", "WORKFLOW_TEMPLATE"].includes(manifest.integrationType) && manifest.executableEntrypoints.length > 0) {
    context.addIssue({ code: "custom", path: ["executableEntrypoints"], message: "STATIC_INTEGRATION_MUST_NOT_DECLARE_EXECUTABLE_ENTRYPOINTS" });
  }
  const entrypointKeys = new Set<string>();
  for (const [index, entrypoint] of manifest.executableEntrypoints.entries()) {
    if (entrypointKeys.has(entrypoint.key)) {
      context.addIssue({ code: "custom", path: ["executableEntrypoints", index, "key"], message: "INTEGRATION_ENTRYPOINT_KEY_DUPLICATE" });
    }
    entrypointKeys.add(entrypoint.key);
  }
});

export const IntegrationReviewEvidenceSchema = z.object({
  sourceReviewed: z.literal(true),
  licenseReviewed: z.literal(true),
  dependencyReviewed: z.literal(true),
  securityReviewed: z.literal(true),
  compatibilityReviewed: z.literal(true),
  reviewerId: z.string().min(1).max(160),
  reviewedAt: z.string().datetime(),
  evidenceDigest: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();

export const IntegrationReviewSubmissionSchema = IntegrationReviewEvidenceSchema.omit({ reviewerId: true });

export const ToolGrantRequestSchema = z.object({
  projectId: z.string().min(1).max(100),
  agentId: z.string().min(1).max(160),
  agentVersionId: z.string().min(1).max(160),
  integrationId: z.string().min(3).max(160),
  integrationVersion: z.string().min(1).max(80),
  integrationDigest: Sha256Schema,
  capabilityId: z.string().min(2).max(120),
  expiresAt: z.string().datetime(),
  maxCalls: z.number().int().min(1).max(10000),
  maxOutputBytes: z.number().int().min(1024).max(100 * 1024 * 1024),
}).strict();

export type IntegrationManifestInput = z.infer<typeof IntegrationManifestSchema>;
export type ToolGrantRequestInput = z.infer<typeof ToolGrantRequestSchema>;
