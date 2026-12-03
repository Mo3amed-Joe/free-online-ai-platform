import type { AgentDefinition } from "../agents/agent.schemas";

interface ActiveAgentLookup {
  findActiveDefinition(tenantId: string, agentId: string): Promise<{
    id: string;
    key: string;
    version: string;
    definition: AgentDefinition;
  } | null>;
}

interface WorkflowModelRouter {
  execute(
    input: {
      selection: Record<string, unknown>;
      operation: "CHAT";
      messages: Array<{ role: "system" | "user"; content: string }>;
      parameters: Record<string, unknown>;
      requestId: string;
      maxFallbacks: number;
    },
    scope: { tenantId: string; projectId: string; userId?: string; agentId?: string },
    signal?: AbortSignal,
  ): Promise<{
    result: {
      output: unknown;
      usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
      routing?: { routedVia?: string; fallbackAttempts?: number; fallbackTrail?: string };
    };
    providerKey: string;
    modelKey: string;
    fallbackCount: number;
  }>;
}

export class AgentWorkflowStepExecutor {
  constructor(
    private readonly agents: ActiveAgentLookup,
    private readonly router: WorkflowModelRouter,
  ) {}

  async execute(input: {
    tenantId: string;
    requestedById: string;
    runId: string;
    stepId: string;
    projectId: string;
    config: Record<string, unknown>;
    state: Record<string, unknown>;
    signal: AbortSignal;
  }) {
    const agentId = input.config.agentId;
    if (typeof agentId !== "string" || agentId.length < 1 || agentId.length > 160) {
      throw new Error("WORKFLOW_AGENT_CONFIG_INVALID");
    }
    const agent = await this.agents.findActiveDefinition(input.tenantId, agentId);
    if (!agent) throw new Error("AGENT_NOT_AVAILABLE");

    // Tool execution remains disabled until a server-enforced, scoped tool-grant
    // and isolated runtime path is connected. Never silently ignore declared tools.
    if (agent.definition.allowedTools.length > 0) {
      throw new Error("AGENT_TOOL_EXECUTION_NOT_ENABLED");
    }

    const inputKey = input.config.inputKey === undefined ? "input" : input.config.inputKey;
    if (typeof inputKey !== "string" || inputKey.length < 1 || inputKey.length > 120) {
      throw new Error("WORKFLOW_AGENT_INPUT_KEY_INVALID");
    }
    const userInput = input.state[inputKey];
    if (userInput === undefined) throw new Error("WORKFLOW_AGENT_INPUT_MISSING");
    const userContent = typeof userInput === "string" ? userInput : JSON.stringify(userInput);
    if (typeof userContent !== "string" || userContent.length > 20_000) {
      throw new Error("WORKFLOW_AGENT_INPUT_TOO_LARGE");
    }

    const selection = isRecord(input.config.selection) ? input.config.selection : {};
    const parameters = normalizeParameters(input.config.parameters);
    const maxFallbacks = input.config.maxFallbacks === undefined ? 0 : input.config.maxFallbacks;
    if (!Number.isSafeInteger(maxFallbacks) || (maxFallbacks as number) < 0 || (maxFallbacks as number) > 2) {
      throw new Error("WORKFLOW_AGENT_FALLBACK_LIMIT_INVALID");
    }

    const routed = await this.router.execute({
      selection: {
        ...selection,
        capabilities: ["TEXT_GENERATION"],
        requireFree: true,
        requirePrivacyApproved: true,
      },
      operation: "CHAT",
      messages: [
        { role: "system", content: agent.definition.systemInstructions },
        { role: "user", content: userContent },
      ],
      parameters,
      requestId: `workflow:${input.runId}:${input.stepId}`,
      maxFallbacks: maxFallbacks as number,
    }, { tenantId: input.tenantId, projectId: input.projectId, userId: input.requestedById, agentId: agent.id }, input.signal);

    return {
      output: {
        agentId: agent.id,
        agentKey: agent.key,
        agentVersion: agent.version,
        providerKey: routed.providerKey,
        requestedModel: routed.modelKey,
        fallbackCount: routed.fallbackCount,
        content: routed.result.output,
        ...(routed.result.usage ? { usage: routed.result.usage } : {}),
        ...(routed.result.routing ? { routing: routed.result.routing } : {}),
      },
    };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function normalizeParameters(value: unknown): Record<string, unknown> {
  if (value === undefined) return { max_tokens: 2048 };
  if (!isRecord(value)) throw new Error("WORKFLOW_AGENT_PARAMETERS_INVALID");
  const allowed = new Set(["max_tokens", "temperature", "top_p"]);
  if (Object.keys(value).some((key) => !allowed.has(key))) {
    throw new Error("WORKFLOW_AGENT_PARAMETERS_INVALID");
  }
  const maxTokens = value.max_tokens ?? 2048;
  const temperature = value.temperature ?? 0.2;
  const topP = value.top_p ?? 1;
  if (!Number.isSafeInteger(maxTokens) || (maxTokens as number) < 1 || (maxTokens as number) > 8192) {
    throw new Error("WORKFLOW_AGENT_PARAMETERS_INVALID");
  }
  if (typeof temperature !== "number" || !Number.isFinite(temperature) || temperature < 0 || temperature > 2) {
    throw new Error("WORKFLOW_AGENT_PARAMETERS_INVALID");
  }
  if (typeof topP !== "number" || !Number.isFinite(topP) || topP <= 0 || topP > 1) {
    throw new Error("WORKFLOW_AGENT_PARAMETERS_INVALID");
  }
  return { max_tokens: maxTokens, temperature, top_p: topP };
}
