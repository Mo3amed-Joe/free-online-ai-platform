-- Governance: tenant catalog entries (custom skills, roles, plugin manifests) and single-use user approvals.
-- Plugins are declarative JSON only; no plugin code is stored or executed.
-- Rollback: DROP TABLE "action_approvals"; DROP TABLE "catalog_entries";
CREATE TABLE "catalog_entries" (
    "id" TEXT NOT NULL,
    "tenantId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DISABLED',
    "definition" JSONB NOT NULL,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "catalog_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "catalog_entries_kind_check" CHECK ("kind" IN ('SKILL','ROLE','PLUGIN')),
    CONSTRAINT "catalog_entries_status_check" CHECK ("status" IN ('ENABLED','DISABLED'))
);
CREATE UNIQUE INDEX "catalog_entries_tenantId_kind_key_key" ON "catalog_entries"("tenantId", "kind", "key");
CREATE INDEX "catalog_entries_tenantId_kind_status_idx" ON "catalog_entries"("tenantId", "kind", "status");
ALTER TABLE "catalog_entries" ADD CONSTRAINT "catalog_entries_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "catalog_entries" ADD CONSTRAINT "catalog_entries_createdBy_fkey"
  FOREIGN KEY ("tenantId", "createdById") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "catalog_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "catalog_entries" FORCE ROW LEVEL SECURITY;
CREATE POLICY catalog_entries_tenant_scope ON "catalog_entries"
  USING ("tenantId"::text = current_setting('app.tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.tenant_id', true));

CREATE TABLE "action_approvals" (
    "id" TEXT NOT NULL,
    "tenantId" UUID NOT NULL,
    "projectId" TEXT NOT NULL,
    "requestedById" UUID NOT NULL,
    "agentKey" TEXT,
    "roleKey" TEXT NOT NULL,
    "actionKey" TEXT NOT NULL,
    "risk" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "decidedById" UUID,
    "decisionComment" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "decidedAt" TIMESTAMP(3),
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "action_approvals_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "action_approvals_status_check" CHECK ("status" IN ('PENDING','APPROVED','REJECTED','CONSUMED')),
    CONSTRAINT "action_approvals_risk_check" CHECK ("risk" IN ('EXTERNAL','IRREVERSIBLE')),
    CONSTRAINT "action_approvals_decided_check" CHECK ("status" = 'PENDING' OR "decidedById" IS NOT NULL)
);
CREATE INDEX "action_approvals_tenantId_projectId_status_createdAt_idx" ON "action_approvals"("tenantId", "projectId", "status", "createdAt");
CREATE INDEX "action_approvals_lookup_idx" ON "action_approvals"("tenantId", "projectId", "roleKey", "actionKey", "payloadHash");
ALTER TABLE "action_approvals" ADD CONSTRAINT "action_approvals_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "action_approvals" ADD CONSTRAINT "action_approvals_project_fkey"
  FOREIGN KEY ("tenantId", "projectId") REFERENCES "project_workspaces"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "action_approvals" ADD CONSTRAINT "action_approvals_requester_fkey"
  FOREIGN KEY ("tenantId", "requestedById") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "action_approvals" ADD CONSTRAINT "action_approvals_decider_fkey"
  FOREIGN KEY ("tenantId", "decidedById") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "action_approvals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "action_approvals" FORCE ROW LEVEL SECURITY;
CREATE POLICY action_approvals_tenant_scope ON "action_approvals"
  USING ("tenantId"::text = current_setting('app.tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.tenant_id', true));
