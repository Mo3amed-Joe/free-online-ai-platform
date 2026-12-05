-- Quota ledger: operator-declared limits and measured usage per provider connection.
-- Additive only. Tenant-scoped row-level security; no project scope (limits apply across projects).
CREATE TABLE "provider_quota_limits" (
    "id" TEXT NOT NULL,
    "tenantId" UUID NOT NULL,
    "providerId" TEXT NOT NULL,
    "modelScope" TEXT NOT NULL DEFAULT '_',
    "metric" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "limitValue" BIGINT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'USER_DECLARED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "provider_quota_limits_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "provider_quota_limits_metric_check" CHECK ("metric" IN ('REQUESTS', 'TOKENS')),
    CONSTRAINT "provider_quota_limits_period_check" CHECK ("period" IN ('MINUTE', 'DAY', 'MONTH')),
    CONSTRAINT "provider_quota_limits_value_check" CHECK ("limitValue" > 0)
);

CREATE UNIQUE INDEX "provider_quota_limits_scope_key" ON "provider_quota_limits"("tenantId", "providerId", "modelScope", "metric", "period");

CREATE TABLE "provider_quota_usage" (
    "tenantId" UUID NOT NULL,
    "providerId" TEXT NOT NULL,
    "modelScope" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "requests" BIGINT NOT NULL DEFAULT 0,
    "tokens" BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT "provider_quota_usage_pkey" PRIMARY KEY ("tenantId", "providerId", "modelScope", "period", "windowStart"),
    CONSTRAINT "provider_quota_usage_period_check" CHECK ("period" IN ('MINUTE', 'DAY', 'MONTH')),
    CONSTRAINT "provider_quota_usage_nonnegative_check" CHECK ("requests" >= 0 AND "tokens" >= 0)
);

ALTER TABLE "provider_quota_limits" ADD CONSTRAINT "provider_quota_limits_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "provider_quota_limits" ADD CONSTRAINT "provider_quota_limits_tenantId_providerId_fkey" FOREIGN KEY ("tenantId", "providerId") REFERENCES "provider_connections"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "provider_quota_usage" ADD CONSTRAINT "provider_quota_usage_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "provider_quota_usage" ADD CONSTRAINT "provider_quota_usage_tenantId_providerId_fkey" FOREIGN KEY ("tenantId", "providerId") REFERENCES "provider_connections"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "provider_quota_limits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "provider_quota_limits" FORCE ROW LEVEL SECURITY;
CREATE POLICY provider_quota_limits_tenant_isolation ON "provider_quota_limits"
USING ("tenantId"::text = current_setting('app.tenant_id', true))
WITH CHECK ("tenantId"::text = current_setting('app.tenant_id', true));

ALTER TABLE "provider_quota_usage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "provider_quota_usage" FORCE ROW LEVEL SECURITY;
CREATE POLICY provider_quota_usage_tenant_isolation ON "provider_quota_usage"
USING ("tenantId"::text = current_setting('app.tenant_id', true))
WITH CHECK ("tenantId"::text = current_setting('app.tenant_id', true));
