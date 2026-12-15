export type IntegrationType =
  | "SKILL"
  | "MCP_SERVER"
  | "CLI_TOOL"
  | "TOOL_CATALOG"
  | "DESKTOP_CONNECTOR"
  | "REVIEW_CONNECTOR"
  | "CONTEXT_ADAPTER"
  | "AGENT_CLIENT"
  | "RESEARCH_CONNECTOR"
  | "DESIGN_ASSET"
  | "WORKFLOW_TEMPLATE";

export type IntegrationLifecycleState =
  | "DISCOVERED"
  | "SOURCE_REVIEW"
  | "SECURITY_REVIEW"
  | "LICENSE_REVIEW"
  | "COMPATIBILITY_REVIEW"
  | "APPROVED"
  | "STAGED"
  | "INSTALLED"
  | "CONFIGURED"
  | "VERIFIED"
  | "ENABLED"
  | "DEGRADED"
  | "DISABLED"
  | "BLOCKED"
  | "QUARANTINED"
  | "REJECTED"
  | "REMOVED";

export type IntegrationRiskTier =
  | "R0_STATIC_READ"
  | "R1_PROJECT_READ"
  | "R2_PROJECT_WRITE"
  | "R3_LOCAL_PROCESS"
  | "R4_NETWORK"
  | "R5_SENSITIVE";

export interface IntegrationSource {
  repositoryUrl: string;
  commitSha: string;
  releaseTag?: string;
  archiveSha256?: string;
}

export interface IntegrationLicense {
  spdxId: string | "UNVERIFIED";
  licenseUrl?: string;
  reviewedAt?: string;
  evidenceRef?: string;
}

export interface IntegrationCapability {
  id: string;
  description: string;
  riskTier: IntegrationRiskTier;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  requiresApproval: boolean;
  networkDestinations: string[];
}

export interface IntegrationResourceLimits {
  cpuMillis: number;
  memoryBytes: number;
  diskBytes: number;
  processCount: number;
  wallClockMs: number;
  maxOutputBytes: number;
}

export interface ExternalIntegrationManifest {
  schemaVersion: 1;
  integrationId: string;
  displayName: string;
  integrationType: IntegrationType;
  publisher: string;
  version: string;
  source: IntegrationSource;
  license: IntegrationLicense;
  supportedPlatforms: Array<"linux" | "darwin" | "win32">;
  runtimeRequirements: {
    node?: string;
    python?: string;
    mcpProtocol?: string;
    bun?: string;
    ffmpeg?: string;
    blender?: string;
  };
  dependencies: Array<{
    name: string;
    kind: "EXECUTABLE" | "APPLICATION" | "SERVICE" | "API";
    versionRange?: string;
    required: boolean;
    provisioning: "USER_MANAGED" | "RUNTIME_MANAGED" | "OPTIONAL";
    costClass: "FREE" | "PAID_OR_UNKNOWN" | "USER_OWNED";
  }>;
  capabilities: IntegrationCapability[];
  executableEntrypoints: Array<{
    key: string;
    executableDigest: string;
    argumentSchema: Record<string, unknown>;
  }>;
  resourceLimits: IntegrationResourceLimits;
  dataHandling: {
    dataClasses: string[];
    retention: string;
    telemetry: "NONE" | "LOCAL_ONLY" | "EXTERNAL";
    externalDestinations: string[];
  };
}

export interface IntegrationReviewEvidence {
  sourceReviewed: boolean;
  licenseReviewed: boolean;
  dependencyReviewed: boolean;
  securityReviewed: boolean;
  compatibilityReviewed: boolean;
  reviewerId: string;
  reviewedAt: string;
  evidenceDigest: string;
}

export interface ToolGrantScope {
  tenantId: string;
  projectId: string;
  requestedByUserId: string;
  approvedByUserId?: string;
  approvedAt?: string;
  agentId: string;
  agentVersionId: string;
  integrationId: string;
  integrationVersion: string;
  integrationDigest: string;
  capabilityId: string;
  riskTier: IntegrationRiskTier;
  expiresAt: string;
  maxCalls: number;
  maxOutputBytes: number;
  networkDestinations: string[];
  approvalRequired: boolean;
}
