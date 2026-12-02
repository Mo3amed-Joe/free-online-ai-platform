import { describe, expect, it, vi } from "vitest";
import { WorkflowEngineService, type WorkflowStepExecutor } from "../../apps/api/src/modules/workflows/workflow-engine.service";
import type { WorkflowRepository, WorkflowRunRecord } from "../../apps/api/src/modules/workflows/workflow.types";

const actor = { tenantId: "tenant-a", userId: "user-a" };
const projectId = "project-a";
const runId = "run-a";

function fixtures(step: { id: string; type: string; config?: Record<string, unknown> }) {
  const run: WorkflowRunRecord = {
    id: runId,
    tenantId: actor.tenantId,
    workflowId: "workflow-a",
    projectId,
    status: "PENDING",
    state: { input: { topic: "test" }, completedSteps: [], stepAttempts: {} },
  };
  const workflow = {
    id: "workflow-a",
    tenantId: actor.tenantId,
    key: "test-workflow",
    version: "1.0.0",
    status: "ACTIVE",
    projectId,
    definition: {
      key: "test-workflow",
      name: "Test Workflow",
      version: "1.0.0",
      description: "",
      steps: [{
        id: step.id,
        name: step.id,
        type: step.type,
        config: step.config ?? {},
        dependsOn: [],
        retryLimit: 0,
        timeoutMs: 10_000,
      }],
    },
  };
  let claims = 0;
  const repository = {
    findRun: vi.fn(async () => ({ ...run, state: { ...run.state } })),
    findWorkflow: vi.fn(async () => workflow),
    claimRun: vi.fn(async () => {
      claims += 1;
      run.status = "RUNNING";
      return { run: { ...run, state: { ...run.state } }, fencingToken: BigInt(claims) };
    }),
    renewRunLease: vi.fn(async () => true),
    releaseRunLease: vi.fn(async () => undefined),
    updateRun: vi.fn(async (_tenant: string, _id: string, _project: string, update: Partial<WorkflowRunRecord>) => {
      if (update.status) run.status = update.status;
      if (update.state) run.state = update.state;
    }),
  };
  return { run, workflow, repository: repository as unknown as WorkflowRepository };
}

describe("WorkflowEngineService durable run control", () => {
  it("claims a fenced lease and releases it after a successful run", async () => {
    const { repository } = fixtures({ id: "wait", type: "WAIT", config: { waitMs: 0 } });
    const executor: WorkflowStepExecutor = { execute: vi.fn(async () => ({ output: { done: true } })) };
    const engine = new WorkflowEngineService(repository, executor);

    await expect(engine.resume(actor, runId, projectId)).resolves.toMatchObject({ status: "SUCCEEDED" });
    expect(repository.claimRun).toHaveBeenCalledWith(expect.objectContaining({
      tenantId: actor.tenantId, runId, projectId, leaseMs: 30_000,
    }));
    expect(vi.mocked(repository.updateRun).mock.calls.every((call) => call[4]?.fencingToken === 1n)).toBe(true);
    expect(repository.releaseRunLease).toHaveBeenCalledWith(expect.objectContaining({
      tenantId: actor.tenantId, runId, projectId, fencingToken: 1n,
    }));
  });

  it("can resume a WAITING_APPROVAL run after its approval has been decided", async () => {
    const { run, repository } = fixtures({ id: "approval", type: "APPROVAL" });
    const executor: WorkflowStepExecutor = {
      execute: vi.fn()
        .mockResolvedValueOnce({ waitingApproval: true })
        .mockResolvedValueOnce({ output: { approved: true } }),
    };
    const engine = new WorkflowEngineService(repository, executor);

    await expect(engine.resume(actor, runId, projectId)).resolves.toMatchObject({ status: "WAITING_APPROVAL" });
    expect(run.status).toBe("WAITING_APPROVAL");

    await expect(engine.resume(actor, runId, projectId)).resolves.toMatchObject({ status: "SUCCEEDED" });
    expect(executor.execute).toHaveBeenCalledTimes(2);
    expect(repository.claimRun).toHaveBeenCalledTimes(2);
  });

  it("aborts an active provider-backed step when the run is cancelled", async () => {
    const { run, repository } = fixtures({ id: "agent", type: "AGENT", config: { agentId: "agent-a" } });
    const executor: WorkflowStepExecutor = {
      execute: vi.fn((input: Parameters<WorkflowStepExecutor["execute"]>[0]) => new Promise<never>((_resolve, reject) => {
        const { signal } = input;
        signal.addEventListener("abort", () => reject(new Error("PROVIDER_CANCELLED")), { once: true });
      })),
    };
    const engine = new WorkflowEngineService(repository, executor);
    const running = engine.resume(actor, runId, projectId);
    await vi.waitFor(() => expect(executor.execute).toHaveBeenCalledTimes(1));

    await expect(engine.cancel(actor, runId, projectId)).resolves.toMatchObject({ status: "CANCELLED" });
    await expect(running).resolves.toMatchObject({ status: "CANCELLED" });
    expect(run.status).toBe("CANCELLED");
  });
});
