import { describe, expect, it } from "vitest";
import { WorkflowDefinitionSchema } from "../../apps/api/src/modules/workflows/workflow.schemas";

const base = { key: "research-pipeline", name: "Research Pipeline", version: "1.0.0" };

describe("workflow agent step schema", () => {
  it("accepts a configured model-only AGENT step", () => {
    expect(WorkflowDefinitionSchema.safeParse({
      ...base,
      steps: [{ id: "research", name: "Research", type: "AGENT", config: { agentId: "agent-1" } }],
    }).success).toBe(true);
  });

  it("rejects AGENT steps without an agent ID", () => {
    expect(WorkflowDefinitionSchema.safeParse({
      ...base,
      steps: [{ id: "research", name: "Research", type: "AGENT", config: {} }],
    }).success).toBe(false);
  });

  it.each(["MODEL", "TOOL", "EXECUTION", "NOTIFICATION"])("keeps unimplemented %s steps blocked", (type) => {
    expect(WorkflowDefinitionSchema.safeParse({
      ...base,
      steps: [{ id: "unsupported", name: "Unsupported", type, config: {} }],
    }).success).toBe(false);
  });

  it("rejects invalid generation budgets before activation", () => {
    expect(WorkflowDefinitionSchema.safeParse({
      ...base,
      steps: [{
        id: "research",
        name: "Research",
        type: "AGENT",
        config: { agentId: "agent-1", maxFallbacks: 5, parameters: { max_tokens: 9000 } },
      }],
    }).success).toBe(false);
  });
});
