import { GatewayRequestSchema } from "./provider.schemas";
import type {
  CredentialResolver,
  ProviderRepository,
  ProviderExecutionRequest,
  ProviderExecutionResult,
  ProviderRequestScope,
  ProviderStreamEvent,
} from "./provider.types";
import { ProviderAdapterRegistry } from "./provider-adapter.registry";
import { isLocalAggregatorProviderKey } from "./provider-ecosystem.schemas";
import { actualCostUsd, isQuotaLimited, modelTier, parseQuotaPolicy, worstCaseCostUsd } from "./model-tier";
import { DenyFreeQuotaGuard, type FreeQuotaGuard } from "./free-quota.guard";
import { DenyPaidSpendGuard, type PaidSpendGuard } from "./paid-spend.guard";

export interface GatewayUsageRecorder {
  record(input: {
    scope: ProviderRequestScope;
    requestId: string;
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
    tier?: "FREE" | "PAID";
    costUsd?: number;
    costEstimated?: boolean;
  }): Promise<void>;
}

export interface ProviderCostPolicy {
  assertAllowed(provider: import("./provider.types").ProviderRecord): void;
}

export class FreeOnlyProviderPolicy implements ProviderCostPolicy {
  assertAllowed(_provider: import("./provider.types").ProviderRecord) {
    // Billing eligibility is model/offer scoped, never provider scoped:
    // one provider can expose free, limited, trial and paid models together.
    // The selected model is checked by isFreeModel() before credentials are
    // resolved or any upstream request is sent. Limited offers stay blocked
    // unless their own model-level policy proves them eligible.
  }
}

export class UnifiedGatewayService {
  constructor(
    private readonly providers: ProviderRepository,
    private readonly adapters: ProviderAdapterRegistry,
    private readonly credentials: CredentialResolver,
    private readonly usage: GatewayUsageRecorder,
    private readonly costPolicy: ProviderCostPolicy = new FreeOnlyProviderPolicy(),
    private readonly spendGuard: PaidSpendGuard = new DenyPaidSpendGuard(),
    private readonly quotaGuard: FreeQuotaGuard = new DenyFreeQuotaGuard(),
  ) {}

  /** All admission checks and reservations. The caller owns `release` from here on and must call it exactly once. */
  private async prepare(raw: unknown, scope: ProviderRequestScope) {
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
    if (!model.privacyApproved) throw new Error("MODEL_PRIVACY_NOT_APPROVED");
    if (provider.key === "freellmapi" && /^(?:auto(?::|$)|fusion$)/i.test(input.modelKey)) {
      throw new Error("AGGREGATOR_VIRTUAL_ROUTE_REQUIRES_UPSTREAM_POLICY");
    }
    if (isLocalAggregatorProviderKey(provider.key) && model.billingMode === "SELF_HOSTED") {
      throw new Error("AGGREGATOR_UPSTREAM_MODEL_CANNOT_BE_SELF_HOSTED");
    }
    // Two strictly separated sections. A request names its tier and a model of the
    // other tier is never used, so there is no silent free-to-paid fallback.
    const tier = modelTier(model);
    if (tier === "BLOCKED") throw new Error(input.tier === "FREE" ? "MODEL_BLOCKED_BY_FREE_ONLY_POLICY" : "MODEL_NOT_ELIGIBLE_FOR_PAID_TIER");
    if (tier !== input.tier) throw new Error("MODEL_TIER_MISMATCH");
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
    // Tool use needs a model verified for it; the check never relies on the model "probably" supporting tools.
    const usesTools = Boolean(input.tools?.length) ||
      Boolean(input.messages?.some((message) => message.toolCalls?.length || message.toolCallId));
    if (usesTools && !model.capabilities.includes("TOOL_CALLING")) throw new Error("MODEL_CAPABILITY_MISMATCH");
    const outputLimit = input.parameters.max_tokens ?? input.parameters.max_completion_tokens;
    if (typeof outputLimit === "number" && model.maxOutputTokens !== null && outputLimit > model.maxOutputTokens) {
      throw new Error("MODEL_OUTPUT_LIMIT_EXCEEDED");
    }

    let paidPrices: { inputPricePerMillion: number; outputPricePerMillion: number } | undefined;
    let worstCase = 0;
    if (tier === "PAID") {
      if (model.inputPricePerMillion === null || model.outputPricePerMillion === null) throw new Error("PAID_MODEL_PRICING_REQUIRED");
      const maxOutput = typeof outputLimit === "number" ? outputLimit : model.maxOutputTokens;
      if (maxOutput === null || maxOutput === undefined) throw new Error("PAID_MAX_OUTPUT_REQUIRED");
      paidPrices = { inputPricePerMillion: model.inputPricePerMillion, outputPricePerMillion: model.outputPricePerMillion };
      worstCase = worstCaseCostUsd({ promptCharacters: promptCharacters(input), maxOutputTokens: maxOutput, ...paidPrices });
    }

    // A free offer with a documented limit runs only under an enforced, valid quota policy.
    const quotaPolicy = isQuotaLimited(model) ? parseQuotaPolicy(model.rateLimits) : null;
    if (isQuotaLimited(model) && !quotaPolicy) throw new Error("MODEL_QUOTA_POLICY_REQUIRED");

    const credential = await this.credentials.resolve(provider.secretReference, scope);

    const request: ProviderExecutionRequest = {
      model: input.modelKey,
      operation: input.operation,
      ...(input.messages
        ? { messages: input.messages.map((message) => ({
            role: message.role,
            content: message.content ?? null,
            ...(message.toolCalls?.length ? { toolCalls: message.toolCalls } : {}),
            ...(message.toolCallId ? { toolCallId: message.toolCallId } : {}),
          })) }
        : {}),
      ...(input.tools?.length ? { tools: input.tools } : {}),
      ...(input.tools?.length && input.toolChoice ? { toolChoice: input.toolChoice } : {}),
      ...(input.input !== undefined ? { input: input.input } : {}),
      parameters: input.parameters,
      requestId: input.requestId,
    };

    const releaseQuota = quotaPolicy
      ? await this.quotaGuard.reserve(scope, {
          providerId: provider.id,
          modelRowId: model.id,
          policy: quotaPolicy,
          estimatedTokens: Math.ceil(promptCharacters(input) / 4) +
            (typeof outputLimit === "number" ? outputLimit : model.maxOutputTokens ?? 4096),
        })
      : undefined;
    let releaseSpend: (() => void) | undefined;
    try {
      releaseSpend = tier === "PAID" ? await this.spendGuard.reserve(scope, worstCase) : undefined;
    } catch (error) {
      releaseQuota?.();
      throw error;
    }
    const release = () => { releaseSpend?.(); releaseQuota?.(); };
    return { input, provider, model, adapter, tier, paidPrices, worstCase, request, credential, release, started };
  }

  private recordFailure(p: { input: { requestId: string; modelKey: string; operation: string }; provider: { id: string; key: string }; tier: "FREE" | "PAID"; started: number }, scope: ProviderRequestScope, errorCode: string) {
    return this.usage.record({
      scope,
      requestId: p.input.requestId,
      providerId: p.provider.id,
      providerKey: p.provider.key,
      modelKey: p.input.modelKey,
      operation: p.input.operation,
      ...(scope.taskId ? { taskId: scope.taskId } : {}),
      success: false,
      durationMs: Date.now() - p.started,
      tier: p.tier,
      errorCode,
    });
  }

  async execute(raw: unknown, scope: ProviderRequestScope, externalSignal?: AbortSignal): Promise<ProviderExecutionResult> {
    const prepared = await this.prepare(raw, scope);
    const { input, provider, adapter, tier, paidPrices, worstCase, request, credential, release, started } = prepared;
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
      try {
        await this.usage.record({
          scope,
          requestId: input.requestId,
          providerId: provider.id,
          providerKey: provider.key,
          modelKey: input.modelKey,
          operation: input.operation,
          ...(scope.taskId ? { taskId: scope.taskId } : {}),
          success: false,
          durationMs: Date.now() - started,
          tier,
          errorCode: normalizedError instanceof Error
            ? normalizedError.message
            : "UNKNOWN_ERROR",
        });
      } finally { release(); }
      throw normalizedError;
    } finally {
      clearTimeout(timeout);
      externalSignal?.removeEventListener("abort", abortFromCaller);
    }
    // Paid calls are metered: actual cost from provider-reported tokens, else the worst case.
    const exactCost = paidPrices ? actualCostUsd(result.usage, paidPrices) : null;
    try {
      await this.usage.record({
        scope,
        requestId: input.requestId,
        providerId: provider.id,
        providerKey: provider.key,
        modelKey: input.modelKey,
        operation: input.operation,
        ...(scope.taskId ? { taskId: scope.taskId } : {}),
        success: true,
        durationMs: Date.now() - started,
        tier,
        ...(paidPrices ? { costUsd: exactCost ?? worstCase, costEstimated: exactCost === null } : {}),
        ...(result.usage ? { usage: result.usage } : {}),
        ...(result.routing ? { routing: result.routing } : {}),
      });
    } finally { release(); }
    return result;
  }

  /**
   * Streaming variant of execute() for CHAT. Resolves once the upstream accepted the request, so the
   * router can still fall back before any byte reaches the caller. Usage is recorded and reservations
   * are released when the stream ends, fails or is closed; closing early counts as a cancelled call.
   */
  async stream(raw: unknown, scope: ProviderRequestScope, externalSignal?: AbortSignal): Promise<AsyncIterable<ProviderStreamEvent> & { close(): Promise<void> }> {
    const prepared = await this.prepare(raw, scope);
    const { input, provider, adapter, tier, paidPrices, worstCase, request, credential, release, started } = prepared;
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    if (externalSignal?.aborted) controller.abort();
    else externalSignal?.addEventListener("abort", abortFromCaller, { once: true });
    // Hard ceiling for one streamed call; silence is bounded separately by the adapter's idle timeout.
    const ceiling = setTimeout(() => controller.abort(), MAX_STREAM_MILLISECONDS);
    const cleanup = () => { clearTimeout(ceiling); externalSignal?.removeEventListener("abort", abortFromCaller); };
    const normalize = (error: unknown): Error => externalSignal?.aborted
      ? new Error("PROVIDER_CANCELLED")
      : controller.signal.aborted ? new Error("PROVIDER_TIMEOUT") : error instanceof Error ? error : new Error("UNKNOWN_ERROR");
    if (input.operation !== "CHAT") {
      cleanup(); release();
      throw new Error("PROVIDER_OPERATION_UNSUPPORTED");
    }
    let source: AsyncGenerator<ProviderStreamEvent, void>;
    try {
      source = adapter.stream
        ? await adapter.stream({ ...request, signal: controller.signal }, credential)
        : emulatedStream(await adapter.execute({ ...request, signal: controller.signal }, credential));
    } catch (error) {
      const normalized = normalize(error);
      try { await this.recordFailure(prepared, scope, normalized.message); } finally { cleanup(); release(); }
      throw normalized;
    }
    let usage: ProviderExecutionResult["usage"];
    let ended = false;
    const finish = async (errorCode?: string) => {
      if (ended) return;
      ended = true;
      try {
        if (errorCode) await this.recordFailure(prepared, scope, errorCode);
        else {
          const exactCost = paidPrices ? actualCostUsd(usage, paidPrices) : null;
          await this.usage.record({
            scope, requestId: input.requestId, providerId: provider.id, providerKey: provider.key,
            modelKey: input.modelKey, operation: input.operation,
            ...(scope.taskId ? { taskId: scope.taskId } : {}),
            success: true, durationMs: Date.now() - started, tier,
            ...(paidPrices ? { costUsd: exactCost ?? worstCase, costEstimated: exactCost === null } : {}),
            ...(usage ? { usage } : {}),
          });
        }
      } finally { cleanup(); release(); }
    };
    return {
      [Symbol.asyncIterator]() {
        return {
          async next(): Promise<IteratorResult<ProviderStreamEvent>> {
            if (ended) return { done: true, value: undefined };
            try {
              const step = await source.next();
              if (step.done) { await finish(); return { done: true, value: undefined }; }
              if (step.value.type === "done") usage = step.value.usage;
              return step;
            } catch (error) {
              const normalized = normalize(error);
              await finish(normalized.message);
              throw normalized;
            }
          },
          async return(): Promise<IteratorResult<ProviderStreamEvent>> {
            await closeStream();
            return { done: true, value: undefined };
          },
        };
      },
      close: () => closeStream(),
    };
    async function closeStream() {
      if (ended) return;
      controller.abort();
      try { await source.return(undefined); } catch { /* already failed or closed */ }
      await finish("PROVIDER_CANCELLED");
    }
  }
}

const MAX_STREAM_MILLISECONDS = 10 * 60_000;

/** For adapters without native streaming: the completed answer replayed as one burst of events. */
async function* emulatedStream(result: ProviderExecutionResult): AsyncGenerator<ProviderStreamEvent, void> {
  if (typeof result.output === "string" && result.output) yield { type: "text", text: result.output };
  else if (result.output !== null && result.output !== undefined && typeof result.output !== "string") yield { type: "text", text: JSON.stringify(result.output) };
  for (const [index, call] of (result.toolCalls ?? []).entries()) {
    yield { type: "toolCallDelta", index, id: call.id, name: call.name, arguments: call.arguments };
  }
  yield { type: "done", ...(result.finishReason ? { finishReason: result.finishReason } : {}), ...(result.usage ? { usage: result.usage } : {}) };
}

function promptCharacters(input: { messages?: Array<{ content?: unknown; toolCalls?: unknown }> | undefined; input?: unknown; tools?: unknown }): number {
  const measure = (value: unknown) => (typeof value === "string" ? value.length : (JSON.stringify(value ?? "") ?? "").length);
  return (input.messages ?? []).reduce((sum, message) => sum + measure(message.content) + measure(message.toolCalls ?? ""), 0) +
    measure(input.input) + measure(input.tools ?? "");
}
