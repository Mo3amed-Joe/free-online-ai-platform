import { randomUUID } from "node:crypto";
import type { AgentDefinition } from "../agents/agent.schemas";
import { extractJsonObject } from "../catalog/orchestrator.service";

/** Agent tools are governed action keys; each maps to the runtime job kinds it allows. */
const TOOL_KINDS: Readonly<Record<string, readonly string[]>> = {
  "file.read": ["WORKSPACE_READ", "WORKSPACE_LIST"],
  "file.write": ["WORKSPACE_WRITE"],
  "file.delete": ["WORKSPACE_DELETE"],
  "command.run": ["SANDBOX_PROCESS"],
};
const MAX_TOOL_JOBS = 5;

export interface RuntimeJobDispatcher {
  enqueueJob(
    actor: { tenantId: string; userId: string },
    raw: unknown,
    identity: { roleKey: string; agentKey: string },
  ): Promise<{ approvalRequired: true; approvalId: string } | Record<string, unknown>>;
}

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
    scope: { tenantId: string; projectId: string },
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
    private readonly dispatcher?: RuntimeJobDispatcher,
  ) {}

  async execute(input: {
    tenantId: string;
    runId: string;
    stepId: string;
    projectId: string;
    requestedById?: string;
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

    // Declared tools are only honoured through the role-bound approval gate and the sandboxed runtime.
    // Never silently ignore them, and never run them without a dispatcher.
    const toolMode = agent.definition.allowedTools.length > 0;
    let toolContext: { roleKey: string; deviceId: string; workspaceId: string } | undefined;
    if (toolMode) {
      if (!this.dispatcher || typeof input.requestedById !== "string") throw new Error("AGENT_TOOL_EXECUTION_NOT_ENABLED");
      if (agent.definition.allowedTools.some((tool) => !(tool in TOOL_KINDS))) throw new Error("AGENT_TOOL_UNKNOWN");
      const { roleKey, deviceId, workspaceId } = input.config;
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (typeof roleKey !== "string" || !agent.definition.roles.includes(roleKey)) throw new Error("WORKFLOW_AGENT_ROLE_INVALID");
      if (typeof deviceId !== "string" || !uuid.test(deviceId) || typeof workspaceId !== "string" || !uuid.test(workspaceId)) throw new Error("WORKFLOW_AGENT_WORKSPACE_INVALID");
      toolContext = { roleKey, deviceId, workspaceId };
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
        { role: "system", content: toolMode ? `${agent.definition.systemInstructions}\n\n${toolProtocol(agent.definition.allowedTools)}` : agent.definition.systemInstructions },
        { role: "user", content: userContent },
      ],
      parameters,
      requestId: `workflow:${input.runId}:${input.stepId}`,
      maxFallbacks: maxFallbacks as number,
    }, { tenantId: input.tenantId, projectId: input.projectId }, input.signal);

    let dispatched: Array<Record<string, unknown>> | undefined;
    if (toolContext && this.dispatcher) {
      dispatched = await this.dispatchPlan(routed.result.output, {
        tenantId: input.tenantId, userId: input.requestedById as string, projectId: input.projectId,
        runId: input.runId, stepId: input.stepId, agentKey: agent.key, allowedTools: agent.definition.allowedTools, ...toolContext,
      });
    }

    return {
      output: {
        ...(dispatched ? { dispatched } : {}),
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

  /** Validates the model's plan and submits each job through the gate. Nothing here can approve anything. */
  private async dispatchPlan(output: unknown, c: { tenantId: string; userId: string; projectId: string; runId: string; stepId: string; agentKey: string; allowedTools: string[]; roleKey: string; deviceId: string; workspaceId: string }) {
    const text = typeof output === "string" ? output : JSON.stringify(output);
    let plan: unknown;
    try { plan = extractJsonObject(text); } catch { throw new Error("WORKFLOW_AGENT_TOOL_PLAN_INVALID"); }
    const jobs = isRecord(plan) && Array.isArray(plan.jobs) ? plan.jobs : null;
    if (!jobs || jobs.length > MAX_TOOL_JOBS) throw new Error("WORKFLOW_AGENT_TOOL_PLAN_INVALID");
    const allowedKinds = new Set(c.allowedTools.flatMap((tool) => TOOL_KINDS[tool] ?? []));
    const results: Array<Record<string, unknown>> = [];
    for (const [index, entry] of jobs.entries()) {
      if (!isRecord(entry) || typeof entry.kind !== "string" || !allowedKinds.has(entry.kind) || (entry.payload !== undefined && !isRecord(entry.payload))) {
        results.push({ index, status: "REJECTED", reason: "KIND_NOT_ALLOWED_FOR_AGENT" });
        continue;
      }
      const request = {
        deviceId: c.deviceId, projectId: c.projectId, workspaceId: c.workspaceId, kind: entry.kind,
        payload: (entry.payload ?? {}) as Record<string, unknown>,
        idempotencyKey: `wf-${c.runId}-${c.stepId}-${index}-${randomUUID()}`.slice(0, 160),
      };
      try {
        const queued = await this.dispatcher!.enqueueJob({ tenantId: c.tenantId, userId: c.userId }, request, { roleKey: c.roleKey, agentKey: c.agentKey });
        if ("approvalRequired" in queued) {
          // The exact request is kept so it can be replayed unchanged once the user approves it.
          results.push({ index, kind: entry.kind, status: "APPROVAL_REQUIRED", approvalId: (queued as { approvalId: string }).approvalId, request });
        } else {
          results.push({ index, kind: entry.kind, status: "QUEUED", jobId: (queued as { id?: string }).id ?? null });
        }
      } catch (error) {
        results.push({ index, kind: entry.kind, status: "DENIED", reason: error instanceof Error ? error.message.slice(0, 120) : "UNKNOWN" });
      }
    }
    return results;
  }
}

function toolProtocol(tools: string[]): string {
  const kinds = tools.flatMap((tool) => TOOL_KINDS[tool] ?? []);
  return [
    "You may request workspace work. Reply with ONE JSON object and nothing else:",
    `{"jobs":[{"kind":"<one of ${kinds.join("|")}>","payload":{...}}]}`,
    `At most ${MAX_TOOL_JOBS} jobs. Payloads: WORKSPACE_LIST/READ/DELETE {"path"}, WORKSPACE_WRITE {"path","content"}, SANDBOX_PROCESS {"commandKey","args":[...]}.`,
    "Every job is checked against your role and may need the user's approval before it runs. Use {\"jobs\":[]} if no work is needed.",
  ].join("\n");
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
