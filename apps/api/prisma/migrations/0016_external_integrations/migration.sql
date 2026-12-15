-- Governed external integration catalog, tenant installations, delegated grants, and invocation audit.
CREATE TABLE "integration_catalog_entries" (
  "id" TEXT NOT NULL,
  "integration_id" TEXT NOT NULL,
  "display_name" TEXT NOT NULL,
  "integration_type" TEXT NOT NULL,
  "publisher" TEXT NOT NULL,
  "source_repository_url" TEXT NOT NULL,
  "catalog_state" TEXT NOT NULL DEFAULT 'DISCOVERED',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "integration_catalog_entries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "integration_versions" (
  "id" TEXT NOT NULL,
  "catalog_entry_id" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "commit_sha" TEXT NOT NULL,
  "digest" TEXT,
  "manifest" JSONB NOT NULL,
  "license_evidence" JSONB NOT NULL DEFAULT '{}',
  "review_evidence" JSONB NOT NULL DEFAULT '{}',
  "lifecycle_state" TEXT NOT NULL DEFAULT 'DISCOVERED',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "integration_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tenant_integrations" (
  "id" TEXT NOT NULL,
  "tenant_id" UUID NOT NULL,
  "project_tenant_id" UUID,
  "project_id" TEXT,
  "integration_version_id" TEXT NOT NULL,
  "state" TEXT NOT NULL DEFAULT 'DISABLED',
  "configuration" JSONB NOT NULL DEFAULT '{}',
  "secret_references" JSONB NOT NULL DEFAULT '[]',
  "created_by_id" UUID,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "tenant_integrations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tool_grants" (
  "id" UUID NOT NULL,
  "tenant_id" UUID NOT NULL,
  "project_id" TEXT NOT NULL,
  "agent_id" TEXT NOT NULL,
  "agent_version_id" TEXT NOT NULL,
  "integration_version_id" TEXT NOT NULL,
  "capability_id" TEXT NOT NULL,
  "risk_tier" TEXT NOT NULL,
  "state" TEXT NOT NULL DEFAULT 'PENDING',
  "approval_required" BOOLEAN NOT NULL DEFAULT TRUE,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "max_calls" INTEGER NOT NULL,
  "calls_used" INTEGER NOT NULL DEFAULT 0,
  "max_output_bytes" INTEGER NOT NULL,
  "network_destinations" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "granted_by_id" UUID,
  "revoked_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "tool_grants_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tool_invocations" (
  "id" UUID NOT NULL,
  "tenant_id" UUID NOT NULL,
  "project_id" TEXT NOT NULL,
  "tool_grant_id" UUID NOT NULL,
  "workflow_run_id" TEXT,
  "runtime_job_id" UUID,
  "idempotency_key" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "input_digest" TEXT NOT NULL,
  "output_digest" TEXT,
  "error_code" TEXT,
  "started_at" TIMESTAMP(3),
  "finished_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "tool_invocations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "integration_catalog_entries_integration_id_key" ON "integration_catalog_entries"("integration_id");
CREATE INDEX "integration_catalog_entries_integration_type_catalog_state_idx" ON "integration_catalog_entries"("integration_type", "catalog_state");
CREATE UNIQUE INDEX "integration_versions_catalog_entry_id_version_key" ON "integration_versions"("catalog_entry_id", "version");
CREATE INDEX "integration_versions_lifecycle_state_created_at_idx" ON "integration_versions"("lifecycle_state", "created_at");
CREATE UNIQUE INDEX "tenant_integrations_tenant_id_project_id_integration_version_id_key" ON "tenant_integrations"("tenant_id", "project_id", "integration_version_id");
CREATE INDEX "tenant_integrations_tenant_id_state_created_at_idx" ON "tenant_integrations"("tenant_id", "state", "created_at");
CREATE UNIQUE INDEX "tool_grants_tenant_id_id_key" ON "tool_grants"("tenant_id", "id");
CREATE INDEX "tool_grants_tenant_id_project_id_state_expires_at_idx" ON "tool_grants"("tenant_id", "project_id", "state", "expires_at");
CREATE INDEX "tool_grants_agent_id_agent_version_id_capability_id_idx" ON "tool_grants"("agent_id", "agent_version_id", "capability_id");
CREATE UNIQUE INDEX "tool_invocations_tenant_id_idempotency_key_key" ON "tool_invocations"("tenant_id", "idempotency_key");
CREATE INDEX "tool_invocations_tenant_id_project_id_created_at_idx" ON "tool_invocations"("tenant_id", "project_id", "created_at");
CREATE INDEX "tool_invocations_tool_grant_id_status_idx" ON "tool_invocations"("tool_grant_id", "status");

ALTER TABLE "integration_versions" ADD CONSTRAINT "integration_versions_catalog_entry_id_fkey"
  FOREIGN KEY ("catalog_entry_id") REFERENCES "integration_catalog_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_integrations" ADD CONSTRAINT "tenant_integrations_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_integrations" ADD CONSTRAINT "tenant_integrations_project_scope_fkey"
  FOREIGN KEY ("project_tenant_id", "project_id") REFERENCES "project_workspaces"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_integrations" ADD CONSTRAINT "tenant_integrations_project_scope_check"
  CHECK (("project_tenant_id" IS NULL AND "project_id" IS NULL) OR ("project_tenant_id" = "tenant_id" AND "project_id" IS NOT NULL));
ALTER TABLE "tenant_integrations" ADD CONSTRAINT "tenant_integrations_integration_version_id_fkey"
  FOREIGN KEY ("integration_version_id") REFERENCES "integration_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tool_grants" ADD CONSTRAINT "tool_grants_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tool_grants" ADD CONSTRAINT "tool_grants_tenant_id_project_id_fkey"
  FOREIGN KEY ("tenant_id", "project_id") REFERENCES "project_workspaces"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tool_grants" ADD CONSTRAINT "tool_grants_integration_version_id_fkey"
  FOREIGN KEY ("integration_version_id") REFERENCES "integration_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tool_invocations" ADD CONSTRAINT "tool_invocations_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tool_invocations" ADD CONSTRAINT "tool_invocations_tenant_id_project_id_fkey"
  FOREIGN KEY ("tenant_id", "project_id") REFERENCES "project_workspaces"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tool_invocations" ADD CONSTRAINT "tool_invocations_tenant_id_tool_grant_id_fkey"
  FOREIGN KEY ("tenant_id", "tool_grant_id") REFERENCES "tool_grants"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Enforce tenant and project isolation for all tenant-owned integration records.
ALTER TABLE "tenant_integrations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_integrations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_integrations_scope_isolation" ON "tenant_integrations"
  USING ("tenant_id"::text = current_setting('app.tenant_id', true)
    AND ("project_id" IS NULL OR "project_id" = current_setting('app.project_id', true)))
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true)
    AND ("project_id" IS NULL OR "project_id" = current_setting('app.project_id', true)));

ALTER TABLE "tool_grants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tool_grants" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tool_grants_scope_isolation" ON "tool_grants"
  USING ("tenant_id"::text = current_setting('app.tenant_id', true)
    AND "project_id" = current_setting('app.project_id', true))
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true)
    AND "project_id" = current_setting('app.project_id', true));

ALTER TABLE "tool_invocations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tool_invocations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tool_invocations_scope_isolation" ON "tool_invocations"
  USING ("tenant_id"::text = current_setting('app.tenant_id', true)
    AND "project_id" = current_setting('app.project_id', true))
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true)
    AND "project_id" = current_setting('app.project_id', true));

ALTER TABLE "integration_catalog_entries"
  ADD CONSTRAINT "integration_catalog_entries_state_check"
  CHECK ("catalog_state" IN ('DISCOVERED','SOURCE_REVIEW','SECURITY_REVIEW','LICENSE_REVIEW','COMPATIBILITY_REVIEW','APPROVED','BLOCKED','REJECTED'));
ALTER TABLE "integration_versions"
  ADD CONSTRAINT "integration_versions_state_check"
  CHECK ("lifecycle_state" IN ('DISCOVERED','SOURCE_REVIEW','SECURITY_REVIEW','LICENSE_REVIEW','COMPATIBILITY_REVIEW','APPROVED','STAGED','INSTALLED','CONFIGURED','VERIFIED','ENABLED','DEGRADED','DISABLED','BLOCKED','QUARANTINED','REJECTED','REMOVED'));
ALTER TABLE "tenant_integrations"
  ADD CONSTRAINT "tenant_integrations_state_check"
  CHECK ("state" IN ('STAGED','INSTALLED','CONFIGURED','VERIFIED','ENABLED','DEGRADED','DISABLED','BLOCKED','QUARANTINED','REMOVED'));
ALTER TABLE "tool_grants"
  ADD CONSTRAINT "tool_grants_risk_tier_check"
  CHECK ("risk_tier" IN ('R0_STATIC_READ','R1_PROJECT_READ','R2_PROJECT_WRITE','R3_LOCAL_PROCESS','R4_NETWORK','R5_SENSITIVE'));
ALTER TABLE "tool_grants"
  ADD CONSTRAINT "tool_grants_state_check"
  CHECK ("state" IN ('PENDING','ACTIVE','SUSPENDED','REVOKED','EXPIRED'));
ALTER TABLE "tool_grants"
  ADD CONSTRAINT "tool_grants_limits_check"
  CHECK ("max_calls" > 0 AND "calls_used" >= 0 AND "calls_used" <= "max_calls" AND "max_output_bytes" > 0);
ALTER TABLE "tool_invocations"
  ADD CONSTRAINT "tool_invocations_status_check"
  CHECK ("status" IN ('QUEUED','WAITING_APPROVAL','RUNNING','SUCCEEDED','FAILED','CANCELLED','REJECTED','QUARANTINED'));
