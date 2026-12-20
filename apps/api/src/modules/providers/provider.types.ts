export interface ProviderCredential {
  providerKey: string;
  secretReference: string;
}

export interface ProviderRecord {
  id: string;
  key: string;
  name: string;
  baseUrl: string;
  status: "ACTIVE" | "DISABLED" | "DEGRADED" | "SUSPENDED";
  billingMode: "FREE" | "FREE_LIMITED" | "FREE_TRIAL" | "CREDITS" | "PAY_PER_TOKEN" | "PAY_PER_REQUEST" | "SUBSCRIPTION" | "SELF_HOSTED" | "UNKNOWN";
  freeTierStatus: "VERIFIED_FREE" | "VERIFIED_LIMITED" | "TRIAL" | "PAID" | "UNKNOWN";
  timeoutMs: number;
  apiVersion?: string | null;
  secretReference: string;
  providerType: string;
  authenticationType: "BEARER" | "NONE";
  customHeaders: Record<string, string>;
  healthStatus: "AVAILABLE" | "UNAVAILABLE" | "UNKNOWN";
}

export interface ProviderModelRecord {
  id: string;
  rateLimits: unknown;
  modelId: string;
  capabilities: string[];
  enabled: boolean;
  privacyApproved: boolean;
  billingMode: ProviderRecord["billingMode"];
  freeTierStatus: ProviderRecord["freeTierStatus"];
  contextWindow: number | null;
  maxOutputTokens: number | null;
  inputPricePerMillion: number | null;
  outputPricePerMillion: number | null;
}

export interface ProviderRequestScope {
  tenantId: string;
  projectId: string;
  taskId?: string;
}

export interface FreeLLMAPIUsageSnapshot {
  month: string;
  resetsAt: string;
  requests: number;
  tokens: number;
  byPlatform: Array<{ platform: string; requests: number; tokens: number }>;
  byKey: Array<{
    keyId: number; platform: string; label: string; enabled: boolean;
    requests: number; tokens: number; requestCap: number | null; tokenCap: number | null;
  }>;
}

/** Incremental output of a streamed chat call. `done` is always the last event of a complete stream. */
export type ProviderStreamEvent =
  | { type: "text"; text: string }
  | { type: "toolCallDelta"; index: number; id?: string; name?: string; arguments?: string }
  | { type: "done"; finishReason?: string; usage?: ProviderExecutionResult["usage"] };

export interface ProviderAdapter {
  readonly providerKey: string;
  supports(operation: string): boolean;
  execute(
    request: ProviderExecutionRequest,
    credential: string,
  ): Promise<ProviderExecutionResult>;
  /**
   * Optional true streaming for CHAT. Resolves once the upstream has accepted the request
   * (so callers can still fall back to another model); errors after that surface while iterating.
   */
  stream?(
    request: ProviderExecutionRequest,
    credential: string,
  ): Promise<AsyncGenerator<ProviderStreamEvent, void>>;
  discoverModels?(credential: string, signal?: AbortSignal): Promise<string[]>;
  getUsage?(credential: string, signal?: AbortSignal): Promise<FreeLLMAPIUsageSnapshot>;
}

export interface ToolDefinition {
  name: string;
  description?: string | undefined;
  /** JSON Schema of the arguments object. */
  parameters: Record<string, unknown>;
}

export interface ToolCall {
  id: string;
  name: string;
  /** Arguments as the JSON text the model produced. */
  arguments: string;
}

export type ToolChoice = "auto" | "none" | "required" | { name: string };

export interface ProviderChatMessage {
  role: string;
  content: unknown;
  toolCalls?: ToolCall[] | undefined;
  toolCallId?: string | undefined;
}

export interface ProviderExecutionRequest {
  model: string;
  operation: string;
  messages?: ProviderChatMessage[];
  tools?: ToolDefinition[] | undefined;
  toolChoice?: ToolChoice | undefined;
  input?: unknown;
  parameters: Record<string, unknown>;
  requestId: string;
  signal?: AbortSignal;
}

export interface ProviderExecutionResult {
  output: unknown;
  toolCalls?: ToolCall[] | undefined;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
  providerRequestId?: string;
  finishReason?: string;
  routing?: {
    routedVia?: string;
    fallbackAttempts?: number;
    fallbackTrail?: string;
  };
}

export interface ProviderRepository {
  findByKey(key: string, scope: ProviderRequestScope): Promise<ProviderRecord | null>;
  listActive(scope: ProviderRequestScope): Promise<ProviderRecord[]>;
  findModel(providerId: string, modelId: string, scope: ProviderRequestScope): Promise<ProviderModelRecord | null>;
}

export interface CredentialResolver {
  resolve(secretReference: string, scope: ProviderRequestScope): Promise<string>;
}
