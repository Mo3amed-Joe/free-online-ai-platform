import { GatewayRequestSchema } from "./provider.schemas";
import type {
  CredentialResolver,
  ProviderRepository,
  ProviderExecutionRequest,
  ProviderExecutionResult,
  ProviderRequestScope,
} from "./provider.types";
import { ProviderAdapterRegistry } from "./provider-adapter.registry";
import { isLocalAggregatorProviderKey } from "./provider-ecosystem.schemas";
import type { ProviderQuotaLimits, QuotaReservationInput } from "./provider-quota-ledger.service";

export interface GatewayUsageRecorder {
  record(input: {
    scope: ProviderRequestScope;
    requestId: string;
    credentialReference?: string;
    providerId: string;
    providerKey: string;
    modelKey: string;
    operation: string;
    taskId?: string;
    success: boolean;
    durationMs: number;
    usage?: ProviderExecutionResult["usage"];
    routing?: ProviderExecutionResult["routing"];
    errorCode?: string;
  }): Promise<void>;
}

export interface ProviderCostPolicy {
  assertAllowed(provider: import("./provider.types").ProviderRecord): void;
}

export interface ProviderQuotaLedger {
  reserve(input: QuotaReservationInput): Promise<{ reservationId: string }>;
  settle(input: { scope: ProviderRequestScope; reservationId: string; actualTokens: number; measurement?: "PROVIDER_REPORTED" | "ESTIMATED" }): Promise<void>;
}

export class FreeOnlyProviderPolicy implements ProviderCostPolicy {
  assertAllowed(provider: import("./provider.types").ProviderRecord) {
    // Provider connections may expose mixed billing tiers. Eligibility is
    // checked against the selected model offer, never the provider aggregate.
    void provider;
  }
}

export class UnifiedGatewayService {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly adapters: ProviderAdapterRegistry,
    private readonly credentials: CredentialResolver,
    private readonly usage: GatewayUsageRecorder,
    private readonly costPolicy: ProviderCostPolicy = new FreeOnlyProviderPolicy(),
    private readonly quotaLedger?: ProviderQuotaLedger,
  ) {}

  async execute(raw: unknown, scope: ProviderRequestScope, externalSignal?: AbortSignal): Promise<ProviderExecutionResult> {
    const input = GatewayRequestSchema.parse(raw);
    if (!scope.tenantId || !scope.projectId) throw new Error("PROVIDER_SCOPE_REQUIRED");
    const started = Date.now();

    const provider = await this.providers.findByKey(input.providerKey, scope);
    if (!provider) throw new Error("PROVIDER_NOT_FOUND");
    if (provider.status !== "ACTIVE") throw new Error("PROVIDER_NOT_ACTIVE");
    if (provider.healthStatus !== "AVAILABLE") throw new Error("PROVIDER_HEALTH_CHECK_REQUIRED");
    this.costPolicy.assertAllowed(provider);
    const adapter = this.adapters.get(provider);
    if (!adapter.supports(input.operation)) throw new Error("PROVIDER_OPERATION_UNSUPPORTED");
    const model = await this.providers.findModel(provider.id, input.modelKey, scope);
    if (!model || !model.enabled) throw new Error("MODEL_NOT_AVAILABLE");
    if (model.billingMode !== "SELF_HOSTED") {
      if (!model.offerVerified) {
        throw new Error(model.offerExpiresAt && Date.parse(model.offerExpiresAt) <= Date.now()
          ? "MODEL_OFFER_VERIFICATION_EXPIRED"
          : "MODEL_OFFER_VERIFICATION_REQUIRED");
      }
    }
    if (!model.privacyApproved) throw new Error("MODEL_PRIVACY_NOT_APPROVED");
    if (provider.key === "freellmapi" && /^(?:auto(?::|$)|fusion$)/i.test(input.modelKey)) {
      throw new Error("AGGREGATOR_VIRTUAL_ROUTE_REQUIRES_UPSTREAM_POLICY");
    }
    if (isLocalAggregatorProviderKey(provider.key) && model.billingMode === "SELF_HOSTED") {
      throw new Error("AGGREGATOR_UPSTREAM_MODEL_CANNOT_BE_SELF_HOSTED");
    }
    if (model.billingMode === "SELF_HOSTED" && (!provider.providerType.startsWith("LOCAL_") || isLocalAggregatorProviderKey(provider.key))) {
      throw new Error("SELF_HOSTED_OFFER_REQUIRES_LOCAL_PROVIDER");
    }
    if (!isFreeModel(model)) throw new Error("MODEL_BLOCKED_BY_FREE_ONLY_POLICY");
    const requiredCapability: Record<string, string[]> = {
      CHAT: ["TEXT_GENERATION"],
      STRUCTURED: ["STRUCTURED_OUTPUT"],
      EMBEDDINGS: ["EMBEDDINGS"],
      IMAGE: ["IMAGE_GENERATION"],
      AUDIO: ["AUDIO", "AUDIO_INPUT", "AUDIO_OUTPUT", "SPEECH_TO_TEXT", "TEXT_TO_SPEECH"],
    };
    const acceptedCapabilities = requiredCapability[input.operation] ?? [];
    if (!acceptedCapabilities.some((capability) => model.capabilities.includes(capability))) {
      throw new Error("MODEL_CAPABILITY_MISMATCH");
    }
    const outputLimit = input.parameters.max_tokens ?? input.parameters.max_completion_tokens;
    if (typeof outputLimit === "number" && model.maxOutputTokens !== null && outputLimit > model.maxOutputTokens) {
      throw new Error("MODEL_OUTPUT_LIMIT_EXCEEDED");
    }

    const credential = await this.credentials.resolve(provider.secretReference, scope);
    let quotaReservationId: string | undefined;
    let quotaEstimate = 0;
    const modelQuotaLimits = readQuotaLimits(model.rateLimits);
    const providerQuotaLimits = readQuotaLimits(provider.rateLimits ?? {});
    const perUserQuotaLimits = readNestedQuotaLimits(model.rateLimits, "perUser");
    const perAgentQuotaLimits = readNestedQuotaLimits(model.rateLimits, "perAgent");
    const hasAnyQuotaPolicy = Boolean(modelQuotaLimits || providerQuotaLimits || perUserQuotaLimits || perAgentQuotaLimits);
    if (model.billingMode === "FREE_LIMITED" && model.freeTierStatus === "VERIFIED_LIMITED" && !hasAnyQuotaPolicy) {
      throw new Error("PROVIDER_QUOTA_LIMITS_UNAVAILABLE");
    }
    if (hasAnyQuotaPolicy) {
      if (!this.quotaLedger) throw new Error("PROVIDER_QUOTA_LEDGER_UNAVAILABLE");
      quotaEstimate = estimateRequestTokens(input.messages, input.input, input.parameters, model.maxOutputTokens);
      const reservation = await this.quotaLedger.reserve({
        scope,
        providerId: provider.id,
        providerModelId: model.id,
        credentialReference: provider.secretReference || "provider-no-key:" + provider.id,
        requestId: input.requestId,
        estimatedTokens: quotaEstimate,
        ...(modelQuotaLimits ? { limits: modelQuotaLimits } : {}),
        ...(providerQuotaLimits ? { providerLimits: providerQuotaLimits } : {}),
        ...(perUserQuotaLimits ? { perUserLimits: perUserQuotaLimits } : {}),
        ...(perAgentQuotaLimits ? { perAgentLimits: perAgentQuotaLimits } : {}),
      });
      quotaReservationId = reservation.reservationId;
    }

    const request: ProviderExecutionRequest = {
      model: input.modelKey,
      operation: input.operation,
      ...(input.messages
        ? { messages: input.messages.map((message) => ({
            role: message.role,
            content: message.content ?? null,
          })) }
        : {}),
      ...(input.input !== undefined ? { input: input.input } : {}),
      parameters: input.parameters,
      requestId: input.requestId,
    };

    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    if (externalSignal?.aborted) controller.abort();
    else externalSignal?.addEventListener("abort", abortFromCaller, { once: true });
    const timeout = setTimeout(() => controller.abort(), provider.timeoutMs);
    let result: ProviderExecutionResult;
    try {
      result = await adapter.execute(
        { ...request, signal: controller.signal },
        credential,
      );
    } catch (error) {
      const normalizedError = externalSignal?.aborted
        ? new Error("PROVIDER_CANCELLED")
        : controller.signal.aborted
          ? new Error("PROVIDER_TIMEOUT")
          : error;
      let quotaSettlementFailed = false;
      if (quotaReservationId && this.quotaLedger) {
        try {
          // A failed/ambiguous upstream call is conservatively charged against
          // the reservation because the provider may have accepted the request.
          await this.quotaLedger.settle({ scope, reservationId: quotaReservationId, actualTokens: quotaEstimate, measurement: "ESTIMATED" });
        } catch {
          quotaSettlementFailed = true;
        }
      }
      await this.usage.record({
        scope,
        requestId: input.requestId,
        credentialReference: provider.secretReference || "provider-no-key:" + provider.id,
        providerId: provider.id,
        providerKey: provider.key,
        modelKey: input.modelKey,
        operation: input.operation,
        ...(scope.taskId ? { taskId: scope.taskId } : {}),
        success: false,
        durationMs: Date.now() - started,
        errorCode: quotaSettlementFailed
          ? "QUOTA_SETTLEMENT_FAILED"
          : normalizedError instanceof Error
            ? normalizedError.message
            : "UNKNOWN_ERROR",
      });
      if (quotaSettlementFailed) throw new Error("QUOTA_SETTLEMENT_FAILED");
      throw normalizedError;
    } finally {
      clearTimeout(timeout);
      externalSignal?.removeEventListener("abort", abortFromCaller);
    }
    let quotaSettlementFailed = false;
    if (quotaReservationId && this.quotaLedger) {
      const componentTokens = (result.usage?.inputTokens ?? 0) + (result.usage?.outputTokens ?? 0);
      const reportedTokens = typeof result.usage?.totalTokens === "number" && result.usage.totalTokens > 0
        ? result.usage.totalTokens
        : componentTokens;
      const actualTokens = reportedTokens > 0 ? reportedTokens : quotaEstimate;
      try {
        await this.quotaLedger.settle({ scope, reservationId: quotaReservationId, actualTokens, measurement: reportedTokens > 0 ? "PROVIDER_REPORTED" : "ESTIMATED" });
      } catch {
        quotaSettlementFailed = true;
      }
    }
    await this.usage.record({
      scope,
      requestId: input.requestId,
      credentialReference: provider.secretReference || "provider-no-key:" + provider.id,
      providerId: provider.id,
      providerKey: provider.key,
      modelKey: input.modelKey,
      operation: input.operation,
      ...(scope.taskId ? { taskId: scope.taskId } : {}),
      success: true,
      durationMs: Date.now() - started,
      ...(result.usage ? { usage: result.usage } : {}),
      ...(result.routing ? { routing: result.routing } : {}),
    });
    if (quotaSettlementFailed) throw new Error("QUOTA_SETTLEMENT_FAILED");
    return result;
  }
}

function isFreeModel(model: import("./provider.types").ProviderModelRecord) {
  return model.billingMode === "SELF_HOSTED" ||
    (model.billingMode === "FREE" && model.freeTierStatus === "VERIFIED_FREE") ||
    (model.billingMode === "FREE_LIMITED" && model.freeTierStatus === "VERIFIED_LIMITED");
}

function readQuotaLimits(value: Record<string, unknown>): ProviderQuotaLimits | undefined {
  const read = (key: string) => {
    const candidate = value[key];
    return typeof candidate === "number" && Number.isSafeInteger(candidate) && candidate > 0
      ? candidate
      : undefined;
  };
  const requestsPerMinute = read("requestsPerMinute");
  const tokensPerMinute = read("tokensPerMinute") ??
    (read("inputTokensPerMinute") !== undefined && read("outputTokensPerMinute") !== undefined
      ? Math.min(read("inputTokensPerMinute")!, read("outputTokensPerMinute")!)
      : undefined);
  const requestsPerDay = read("requestsPerDay");
  const tokensPerDay = read("tokensPerDay");
  const requestsPerMonth = read("requestsPerMonth");
  const tokensPerMonth = read("tokensPerMonth");
  const limits: ProviderQuotaLimits = {
    ...(requestsPerMinute !== undefined ? { requestsPerMinute } : {}),
    ...(tokensPerMinute !== undefined ? { tokensPerMinute } : {}),
    ...(requestsPerDay !== undefined ? { requestsPerDay } : {}),
    ...(tokensPerDay !== undefined ? { tokensPerDay } : {}),
    ...(requestsPerMonth !== undefined ? { requestsPerMonth } : {}),
    ...(tokensPerMonth !== undefined ? { tokensPerMonth } : {}),
  };
  return Object.values(limits).some((limit) => limit !== undefined) ? limits : undefined;
}

function readNestedQuotaLimits(value: Record<string, unknown>, key: "perUser" | "perAgent"): ProviderQuotaLimits | undefined {
  const nested = value[key];
  return typeof nested === "object" && nested !== null && !Array.isArray(nested)
    ? readQuotaLimits(nested as Record<string, unknown>)
    : undefined;
}

function estimateRequestTokens(
  messages: unknown,
  input: unknown,
  parameters: Record<string, unknown>,
  modelOutputLimit: number | null,
) {
  const inputLength = JSON.stringify({ messages, input }).length;
  const requestedOutput = parameters.max_tokens ?? parameters.max_completion_tokens;
  const outputTokens = typeof requestedOutput === "number" && Number.isFinite(requestedOutput) && requestedOutput > 0
    ? Math.ceil(requestedOutput)
    : Math.min(modelOutputLimit ?? 4096, 4096);
  return Math.max(1, Math.ceil(inputLength / 4) + outputTokens);
}
