import { z } from "zod";
import type { ProviderRequestScope, ProviderExecutionResult, ProviderStreamEvent } from "../providers/provider.types";
import type { UnifiedGatewayService } from "../providers/unified-gateway.service";
import { ChatMessageSchema, ToolChoiceSchema, ToolsSchema } from "../providers/provider.schemas";
import { ModelSelectionService } from "./model-selection.service";

const SmartRequestSchema = z.object({
  selection: z.record(z.string(), z.unknown()),
  operation: z.enum(["CHAT", "EMBEDDINGS", "IMAGE", "AUDIO", "STRUCTURED"]),
  messages: z.array(ChatMessageSchema).optional(),
  tools: ToolsSchema.optional(),
  toolChoice: ToolChoiceSchema.optional(),
  input: z.unknown().optional(),
  parameters: z.record(z.string(), z.unknown()).default({}),
  requestId: z.string().min(1).max(160),
  maxFallbacks: z.number().int().min(0).max(2).default(0),
  tier: z.enum(["FREE", "PAID"]).default("FREE"),
}).strict();

const RETRYABLE = new Set([
  "PROVIDER_NETWORK_ERROR", "PROVIDER_TIMEOUT", "PROVIDER_UPSTREAM_UNAVAILABLE", "PROVIDER_RATE_LIMITED",
  "FREE_QUOTA_EXCEEDED",
]);

export interface SmartModelRouterResult {
  result: ProviderExecutionResult;
  providerKey: string;
  modelKey: string;
  fallbackCount: number;
  selectionReasons: string[];
}

export interface SmartModelRouterStream {
  events: AsyncIterable<ProviderStreamEvent> & { close(): Promise<void> };
  providerKey: string;
  modelKey: string;
  fallbackCount: number;
  selectionReasons: string[];
}

export class SmartModelRouterService {
  constructor(
    private readonly selection: ModelSelectionService,
    private readonly gateway: UnifiedGatewayService,
  ) {}

  async execute(raw: unknown, scope: ProviderRequestScope, signal?: AbortSignal): Promise<SmartModelRouterResult> {
    const routed = await this.route(raw, scope, (request) => this.gateway.execute(request, scope, signal));
    return { result: routed.value, providerKey: routed.providerKey, modelKey: routed.modelKey, fallbackCount: routed.fallbackCount, selectionReasons: routed.selectionReasons };
  }

  /** Streaming chat. Fallback to another model is possible only until the upstream accepts the request. */
  async stream(raw: unknown, scope: ProviderRequestScope, signal?: AbortSignal): Promise<SmartModelRouterStream> {
    const routed = await this.route(raw, scope, (request) => this.gateway.stream(request, scope, signal), "CHAT");
    return { events: routed.value, providerKey: routed.providerKey, modelKey: routed.modelKey, fallbackCount: routed.fallbackCount, selectionReasons: routed.selectionReasons };
  }

  private async route<T>(
    raw: unknown,
    scope: ProviderRequestScope,
    invoke: (gatewayRequest: Record<string, unknown>) => Promise<T>,
    onlyOperation?: string,
  ): Promise<{ value: T; providerKey: string; modelKey: string; fallbackCount: number; selectionReasons: string[] }> {
    const input = SmartRequestSchema.parse(raw);
    if (onlyOperation && input.operation !== onlyOperation) throw new Error("MODEL_OPERATION_UNSUPPORTED");
    const excludedModels: string[] = [];
    const fallbackReasons: string[] = [];
    const operationCapability: Record<string, string> = {
      CHAT: "TEXT_GENERATION",
      STRUCTURED: "STRUCTURED_OUTPUT",
      EMBEDDINGS: "EMBEDDINGS",
    };
    const requiredCapability = operationCapability[input.operation];
    const usesTools = Boolean(input.tools?.length) ||
      Boolean(input.messages?.some((message) => message.toolCalls?.length || message.toolCallId));
    if (!requiredCapability) throw new Error("MODEL_OPERATION_UNSUPPORTED");
    for (let attempt = 0; attempt <= input.maxFallbacks; attempt += 1) {
      const selection = await this.selection.select({
        ...input.selection,
        tier: input.tier,
        capabilities: [
          ...(Array.isArray(input.selection.capabilities)
            ? input.selection.capabilities.filter((item): item is string => typeof item === "string")
            : []),
          requiredCapability,
          ...(usesTools ? ["TOOL_CALLING"] : []),
        ],
        excludedModels: [...new Set([
          ...((Array.isArray(input.selection.excludedModels)
            ? input.selection.excludedModels.filter((item): item is string => typeof item === "string")
            : [])),
          ...excludedModels,
        ])],
      }, scope);
      const providerKey = selection.model.providerKey;
      if (!providerKey) throw new Error("SELECTED_MODEL_PROVIDER_MISSING");
      try {
        const value = await invoke({
          providerKey,
          modelKey: selection.model.key,
          operation: input.operation,
          tier: input.tier,
          ...(input.messages ? { messages: input.messages } : {}),
          ...(input.tools?.length ? { tools: input.tools } : {}),
          ...(input.toolChoice ? { toolChoice: input.toolChoice } : {}),
          ...(input.input !== undefined ? { input: input.input } : {}),
          parameters: input.parameters,
          requestId: input.requestId,
        });
        return {
          value,
          providerKey,
          modelKey: selection.model.key,
          fallbackCount: attempt,
          selectionReasons: [...selection.reasons, ...fallbackReasons],
        };
      } catch (error) {
        const code = error instanceof Error ? error.message : "UNKNOWN_ERROR";
        if (attempt >= input.maxFallbacks || !RETRYABLE.has(code)) throw error;
        excludedModels.push(`${providerKey}:${selection.model.key}`);
        fallbackReasons.push(`Fallback after ${code} from ${selection.model.key}`);
      }
    }
    throw new Error("NO_COMPATIBLE_MODEL");
  }
}
