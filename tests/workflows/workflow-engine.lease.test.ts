import { describe, expect, it, vi } from "vitest";
import { WorkflowEngineService } from "../../apps/api/src/modules/workflows/workflow-engine.service";
import type { WorkflowRepository, WorkflowRunRecord } from "../../apps/api/src/modules/workflows/workflow.types";

const actor = { tenantId: "tenant-1", userId: "user-1" };
const workflow = {
  id: "workflow-1",
  tenantId: "tenant-1",
  key: "agent-work",
  version: "1.0.0",
  status: "ACTIVE",
  definition: {
    key: "agent-work",
    name: "Agent work",
    description: "",
    version: "1.0.0",
    steps: [{ id: "agent", name: "Agent", type: "AGENT", config: { agentId: "agent-1" }, dependsOn: [], retryLimit: 0, timeoutMs: 10_000 }],
  },
};
const initialRun: WorkflowRunRecord = {
  id: "run-1",
  tenantId: "tenant-1",
  workflowId: "workflow-1",
  projectId: "project-1",
  status: "PENDING",
  currentStepId: null,
  state: { input: "hello", completedSteps: [], stepAttempts: {} },
};

function setup(executor: { execute: ReturnType<typeof vi.fn> }, claim = true) {
  let run = { ...initialRun };
  const repository = {
    findWorkflow: vi.fn().mockResolvedValue(workflow),
    findRun: vi.fn().mockImplementation(async () => ({ ...run })),
    claimRun: vi.fn().mockImplementation(async () => claim ? {
      run: { ...run, status: "RUNNING" },
      fencingToken: 7n,
    } : null),
    renewRunLease: vi.fn().mockResolvedValue(true),
    releaseRunLease: vi.fn().mockResolvedValue(undefined),
    updateRun: vi.fn().mockImplementation(async (_tenantId, _runId, _projectId, update) => {
      run = { ...run, ...update };
    }),
  };
  return { repository, engine: new WorkflowEngineService(repository as unknown as WorkflowRepository, executor), getRun: () => run };
}

describe("WorkflowEngineService durable leases", () => {
  it("claims with a fencing token, fences every worker write, and releases the lease", async () => {
    const executor = { execute: vi.fn().mockResolvedValue({ output: { ok: true } }) };
    const { repository, engine } = setup(executor);
    const result = await engine.resume(actor, "run-1", "project-1");

    expect(result).toMatchObject({ runId: "run-1", status: "SUCCEEDED" });
    expect(repository.claimRun).toHaveBeenCalledWith(expect.objectContaining({
      tenantId: "tenant-1", runId: "run-1", projectId: "project-1", leaseMs: 30_000,
    }));
    expect(repository.updateRun).toHaveBeenCalledWith(
      "tenant-1", "run-1", "project-1", expect.objectContaining({ status: "RUNNING" }),
      expect.objectContaining({ workerId: expect.any(String), fencingToken: 7n }),
    );
    expect(repository.releaseRunLease).toHaveBeenCalledWith(expect.objectContaining({
      tenantId: "tenant-1", runId: "run-1", fencingToken: 7n,
    }));
  });

  it("rejects a run already leased by another worker", async () => {
    const executor = { execute: vi.fn() };
    const { repository, engine } = setup(executor, false);
    await expect(engine.resume(actor, "run-1", "project-1")).rejects.toThrow("WORKFLOW_RUN_ALREADY_CLAIMED");
    expect(executor.execute).not.toHaveBeenCalled();
    expect(repository.releaseRunLease).not.toHaveBeenCalled();
  });

  it("propagates cancellation to the active step and preserves CANCELLED status", async () => {
    const executor = {
      execute: vi.fn().mockImplementation(({ signal }: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(new Error("PROVIDER_CANCELLED")), { once: true });
        }),
      ),
    };
    const { repository, engine } = setup(executor);
    const execution = engine.resume(actor, "run-1", "project-1");
    await vi.waitFor(() => expect(executor.execute).toHaveBeenCalled());
    await engine.cancel(actor, "run-1", "project-1");
    await expect(execution).resolves.toMatchObject({ runId: "run-1", status: "CANCELLED" });
    expect(repository.releaseRunLease).toHaveBeenCalled();
  });
});
