ALTER TABLE "provider_usage"
  ADD COLUMN "requestingUserId" UUID,
  ADD COLUMN "agentId" TEXT;

ALTER TABLE "provider_quota_reservations"
  ADD COLUMN "requestingUserId" UUID,
  ADD COLUMN "agentId" TEXT;

CREATE INDEX "provider_usage_tenant_user_created_idx"
  ON "provider_usage"("tenantId", "requestingUserId", "createdAt");
CREATE INDEX "provider_usage_tenant_agent_created_idx"
  ON "provider_usage"("tenantId", "agentId", "createdAt");
CREATE INDEX "provider_quota_reservations_tenant_user_created_idx"
  ON "provider_quota_reservations"("tenantId", "requestingUserId", "createdAt");
CREATE INDEX "provider_quota_reservations_tenant_agent_created_idx"
  ON "provider_quota_reservations"("tenantId", "agentId", "createdAt");
