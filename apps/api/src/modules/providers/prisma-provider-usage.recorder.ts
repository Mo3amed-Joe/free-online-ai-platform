import { createHash } from "node:crypto";
import { withTenantTransaction } from "../../infrastructure/database/transaction";
import type { GatewayUsageRecorder } from "./unified-gateway.service";

export class PrismaProviderUsageRecorder implements GatewayUsageRecorder {
  async record(input: Parameters<GatewayUsageRecorder["record"]>[0]) {
    await withTenantTransaction(input.scope, async (tx) => {
      const model = await tx.providerModel.findUnique({
        where: { providerId_modelId: { providerId: input.providerId, modelId: input.modelKey } },
        select: { id: true },
      });
      await tx.providerUsage.create({
      data: {
        tenantId: input.scope.tenantId,
        projectId: input.scope.projectId,
        providerId: input.providerId,
        ...(model ? { providerModelId: model.id } : {}),
        requestId: input.requestId,
        ...(input.credentialReference ? { credentialScopeHash: createHash("sha256").update(input.credentialReference).digest("hex") } : {}),
        ...(input.scope.userId ? { requestingUserId: input.scope.userId } : {}),
        ...(input.scope.agentId ? { agentId: input.scope.agentId } : {}),
        ...(input.taskId ? { taskId: input.taskId } : {}),
        operation: input.operation,
        status: input.success ? "SUCCEEDED" : "FAILED",
        ...(input.usage?.inputTokens !== undefined ? { inputTokens: input.usage.inputTokens } : {}),
        ...(input.usage?.outputTokens !== undefined ? { outputTokens: input.usage.outputTokens } : {}),
        durationMs: Math.max(0, Math.round(input.durationMs)),
        ...(input.errorCode ? { errorCode: input.errorCode.slice(0, 100) } : {}),
        metadata: input.routing ? { routing: input.routing } : {},
      },
      select: { id: true },
      });
    });
  }
}
