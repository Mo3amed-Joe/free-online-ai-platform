import { describe, expect, it, vi } from "vitest";
import { AgentWorkflowStepExecutor } from "../../apps/api/src/modules/workflows/agent-workflow-step.executor";

const activeAgent = {
  id: "agent-1",
  key: "researcher",
  version: "1.2.0",
  definition: {
    key: "researcher",
    name: "Researcher",
    description: "Evidence-based researcher",
    systemInstructions: "Use only supplied context and clearly state uncertainty.",
    capabilities: ["RESEARCH"],
    allowedTools: [],
    inputSchema: {},
    outputSchema: {},
    configuration: {},
  },
};

describe("AgentWorkflowStepExecutor", () => {
  const input = {
    tenantId: "tenant-1",
    runId: "run-1",
    stepId: "research",
    projectId: "project-1",
    config: { agentId: "agent-1", selection: { routeMode: "BEST_QUALITY" }, parameters: { max_tokens: 1000 } },
    state: { input: { question: "Compare the sources" } },
    signal: new AbortController().signal,
  };

  it("routes an evaluated agent through the free-only, privacy-approved model router", async () => {
    const agents = { findActiveDefinition: vi.fn().mockResolvedValue(activeAgent) };
    const router = {
      execute: vi.fn().mockResolvedValue({
        result: { output: "Evidence summary", usage: { totalTokens: 42 }, routing: { routedVia: "groq/llama" } },
        providerKey: "freellmapi",
        modelKey: "llama-3.3",
        fallbackCount: 0,
      }),
    };
    const executor = new AgentWorkflowStepExecutor(agents, router);
    const result = await executor.execute(input);

    expect(router.execute).toHaveBeenCalledWith(expect.objectContaining({
      selection: expect.objectContaining({
        capabilities: ["TEXT_GENERATION"],
        requireFree: true,
        requirePrivacyApproved: true,
        routeMode: "BEST_QUALITY",
      }),
      operation: "CHAT",
      messages: [
        { role: "system", content: activeAgent.definition.systemInstructions },
        { role: "user", content: JSON.stringify(input.state.input) },
      ],
      requestId: "workflow:run-1:research",
      maxFallbacks: 0,
    }), { tenantId: "tenant-1", projectId: "project-1" }, input.signal);
    expect(result.output).toMatchObject({
      agentId: "agent-1",
      agentVersion: "1.2.0",
      providerKey: "freellmapi",
      requestedModel: "llama-3.3",
      content: "Evidence summary",
      usage: { totalTokens: 42 },
      routing: { routedVia: "groq/llama" },
    });
  });

  it("rejects inactive or unevaluated agents before provider execution", async () => {
    const agents = { findActiveDefinition: vi.fn().mockResolvedValue(null) };
    const router = { execute: vi.fn() };
    const executor = new AgentWorkflowStepExecutor(agents, router);
    await expect(executor.execute(input)).rejects.toThrow("AGENT_NOT_AVAILABLE");
    expect(router.execute).not.toHaveBeenCalled();
  });

  it("rejects agents that declare tools until the isolated tool-grant runtime exists", async () => {
    const agents = { findActiveDefinition: vi.fn().mockResolvedValue({
      ...activeAgent,
      definition: { ...activeAgent.definition, allowedTools: ["browser.search"] },
    }) };
    const router = { execute: vi.fn() };
    const executor = new AgentWorkflowStepExecutor(agents, router);
    await expect(executor.execute(input)).rejects.toThrow("AGENT_TOOL_EXECUTION_NOT_ENABLED");
    expect(router.execute).not.toHaveBeenCalled();
  });

  it("rejects unconfigured, missing-input and oversized agent requests", async () => {
    const agents = { findActiveDefinition: vi.fn().mockResolvedValue(activeAgent) };
    const router = { execute: vi.fn() };
    const executor = new AgentWorkflowStepExecutor(agents, router);
    await expect(executor.execute({ ...input, config: {} })).rejects.toThrow("WORKFLOW_AGENT_CONFIG_INVALID");
    await expect(executor.execute({ ...input, state: {} })).rejects.toThrow("WORKFLOW_AGENT_INPUT_MISSING");
    await expect(executor.execute({ ...input, state: { input: "x".repeat(20_001) } })).rejects.toThrow("WORKFLOW_AGENT_INPUT_TOO_LARGE");
    expect(router.execute).not.toHaveBeenCalled();
  });

  it("rejects unsafe generation parameters and fallback budgets", async () => {
    const agents = { findActiveDefinition: vi.fn().mockResolvedValue(activeAgent) };
    const router = { execute: vi.fn() };
    const executor = new AgentWorkflowStepExecutor(agents, router);
    await expect(executor.execute({ ...input, config: { agentId: "agent-1", parameters: { tools: ["shell"] } } }))
      .rejects.toThrow("WORKFLOW_AGENT_PARAMETERS_INVALID");
    await expect(executor.execute({ ...input, config: { agentId: "agent-1", maxFallbacks: 3 } }))
      .rejects.toThrow("WORKFLOW_AGENT_FALLBACK_LIMIT_INVALID");
    expect(router.execute).not.toHaveBeenCalled();
  });
});
