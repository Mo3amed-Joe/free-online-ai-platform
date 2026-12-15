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
  "integration_digest" TEXT NOT NULL,
  "capability_id" TEXT NOT NULL,
  "risk_tier" TEXT NOT NULL,
  "state" TEXT NOT NULL DEFAULT 'PENDING',
  "approval_required" BOOLEAN NOT NULL DEFAULT TRUE,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "max_calls" INTEGER NOT NULL,
  "calls_used" INTEGER NOT NULL DEFAULT 0,
  "max_output_bytes" INTEGER NOT NULL,
  "network_destinations" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "requested_by_id" UUID NOT NULL,
  "granted_by_id" UUID,
  "approved_at" TIMESTAMP(3),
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
ALTER TABLE "tool_grants"
  ADD CONSTRAINT "tool_grants_integration_digest_check"
  CHECK ("integration_digest" ~ '^[a-f0-9]{64}
ALTER TABLE "tool_invocations"
  ADD CONSTRAINT "tool_invocations_status_check"
  CHECK ("status" IN ('QUEUED','WAITING_APPROVAL','RUNNING','SUCCEEDED','FAILED','CANCELLED','REJECTED','QUARANTINED'));

-- Seed the ten reviewed source candidates as metadata-only DISCOVERED snapshots.
-- No archives, binaries, dependencies, credentials, or models are downloaded or executed.
INSERT INTO "integration_catalog_entries" ("id","integration_id","display_name","integration_type","publisher","source_repository_url","catalog_state","created_at","updated_at") VALUES
('ext_awesome_design_md','voltagent/awesome-design-md','awesome-design-md','DESIGN_ASSET','VoltAgent','https://github.com/VoltAgent/awesome-design-md','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_ffmpeg_skill','kajisho5/ffmpeg-skill','ffmpeg-skill','SKILL','kajisho5','https://github.com/kajisho5/ffmpeg-skill','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_blender_skills','arjun988/blender-skills','blender-skills','SKILL','arjun988','https://github.com/arjun988/blender-skills','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_last30days','mvanhorn/last30days-skill','last30days','RESEARCH_CONNECTOR','mvanhorn','https://github.com/mvanhorn/last30days-skill','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_superpowers','obra/superpowers','Superpowers','SKILL','obra','https://github.com/obra/superpowers','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_plannotator','backnotprop/plannotator','Plannotator','REVIEW_CONNECTOR','backnotprop','https://github.com/backnotprop/plannotator','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_context_mode','mksglu/context-mode','context-mode','CONTEXT_ADAPTER','mksglu','https://github.com/mksglu/context-mode','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_cli_anything','hkuds/cli-anything','CLI-Anything','TOOL_CATALOG','HKUDS','https://github.com/HKUDS/CLI-Anything','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_orca','stablyai/orca','Orca','AGENT_CLIENT','stablyai','https://github.com/stablyai/orca','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_t3_code','pingdotgg/t3code','T3 Code','AGENT_CLIENT','pingdotgg','https://github.com/pingdotgg/t3code','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT INTO "integration_versions" ("id","catalog_entry_id","version","commit_sha","digest","manifest","license_evidence","review_evidence","lifecycle_state","created_at") VALUES
('extv_awesome_design_md_20261215','ext_awesome_design_md','0.0.0+snapshot.20261215','f263c872e7ca1d41581cfee762df0017ce9018cc',NULL,'{"schemaVersion":1,"integrationId":"voltagent/awesome-design-md","displayName":"awesome-design-md","integrationType":"DESIGN_ASSET","publisher":"VoltAgent","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/VoltAgent/awesome-design-md","commitSha":"f263c872e7ca1d41581cfee762df0017ce9018cc"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{},"dependencies":[],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_ffmpeg_skill_20261215','ext_ffmpeg_skill','0.0.0+snapshot.20261215','041d3f3a8ef97c76a248ea68db72eff2271f3cf9',NULL,'{"schemaVersion":1,"integrationId":"kajisho5/ffmpeg-skill","displayName":"ffmpeg-skill","integrationType":"SKILL","publisher":"kajisho5","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/kajisho5/ffmpeg-skill","commitSha":"041d3f3a8ef97c76a248ea68db72eff2271f3cf9"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{"node":">=22"},"dependencies":[{"name":"FFmpeg","kind":"EXECUTABLE","versionRange":">=6.1","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"}],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_blender_skills_20261215','ext_blender_skills','0.0.0+snapshot.20261215','7b6c2b12b00c9774d4e504f785db32ce9761f250',NULL,'{"schemaVersion":1,"integrationId":"arjun988/blender-skills","displayName":"blender-skills","integrationType":"SKILL","publisher":"arjun988","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/arjun988/blender-skills","commitSha":"7b6c2b12b00c9774d4e504f785db32ce9761f250"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{},"dependencies":[{"name":"Blender","kind":"APPLICATION","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"},{"name":"BlenderMCP","kind":"SERVICE","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"}],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_last30days_20261215','ext_last30days','0.0.0+snapshot.20261215','930df75c30e135cb812d0284cbf1a33d536b7f07',NULL,'{"schemaVersion":1,"integrationId":"mvanhorn/last30days-skill","displayName":"last30days","integrationType":"RESEARCH_CONNECTOR","publisher":"mvanhorn","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/mvanhorn/last30days-skill","commitSha":"930df75c30e135cb812d0284cbf1a33d536b7f07"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{"python":">=3.12"},"dependencies":[{"name":"Python","kind":"EXECUTABLE","versionRange":">=3.12","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"},{"name":"yt-dlp","kind":"EXECUTABLE","required":false,"provisioning":"USER_MANAGED","costClass":"FREE"},{"name":"ScrapeCreators API","kind":"API","required":false,"provisioning":"USER_MANAGED","costClass":"PAID_OR_UNKNOWN"}],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_superpowers_20261215','ext_superpowers','0.0.0+snapshot.20261215','522986dabe61efd8bee711a6ffe30df679cf6195',NULL,'{"schemaVersion":1,"integrationId":"obra/superpowers","displayName":"Superpowers","integrationType":"SKILL","publisher":"obra","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/obra/superpowers","commitSha":"522986dabe61efd8bee711a6ffe30df679cf6195"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{},"dependencies":[],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_plannotator_20261215','ext_plannotator','0.0.0+snapshot.20261215','678c9dc30ad0546df19199cea3383937c4a6e40e',NULL,'{"schemaVersion":1,"integrationId":"backnotprop/plannotator","displayName":"Plannotator","integrationType":"REVIEW_CONNECTOR","publisher":"backnotprop","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/backnotprop/plannotator","commitSha":"678c9dc30ad0546df19199cea3383937c4a6e40e"},"license":{"spdxId":"Apache-2.0 OR MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{"bun":">=1.0"},"dependencies":[{"name":"Bun","kind":"EXECUTABLE","versionRange":">=1.0","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"}],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"Apache-2.0 OR MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_context_mode_20261215','ext_context_mode','0.0.0+snapshot.20261215','610cb0cc6b76fb51f4ef68fb482e75a6d93a1580',NULL,'{"schemaVersion":1,"integrationId":"mksglu/context-mode","displayName":"context-mode","integrationType":"CONTEXT_ADAPTER","publisher":"mksglu","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/mksglu/context-mode","commitSha":"610cb0cc6b76fb51f4ef68fb482e75a6d93a1580"},"license":{"spdxId":"Elastic-2.0"},"supportedPlatforms":["linux"],"runtimeRequirements":{"node":">=24.15.0"},"dependencies":[{"name":"Node.js","kind":"EXECUTABLE","versionRange":">=24.15.0","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"}],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"Elastic-2.0","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_cli_anything_20261215','ext_cli_anything','0.0.0+snapshot.20261215','34f519533bc175d2fe287ab8316b0dd99bb9cc43',NULL,'{"schemaVersion":1,"integrationId":"hkuds/cli-anything","displayName":"CLI-Anything","integrationType":"TOOL_CATALOG","publisher":"HKUDS","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/HKUDS/CLI-Anything","commitSha":"34f519533bc175d2fe287ab8316b0dd99bb9cc43"},"license":{"spdxId":"Apache-2.0"},"supportedPlatforms":["linux"],"runtimeRequirements":{"python":">=3.10"},"dependencies":[{"name":"Python","kind":"EXECUTABLE","versionRange":">=3.10","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"}],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"Apache-2.0","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_orca_20261215','ext_orca','0.0.0+snapshot.20261215','e351d873182c1ea4d997f7106b5acdf8c24af280',NULL,'{"schemaVersion":1,"integrationId":"stablyai/orca","displayName":"Orca","integrationType":"AGENT_CLIENT","publisher":"stablyai","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/stablyai/orca","commitSha":"e351d873182c1ea4d997f7106b5acdf8c24af280"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{},"dependencies":[],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_t3_code_20261215','ext_t3_code','0.0.0+snapshot.20261215','3896b36e4fe103e20f0415f3fc89ebc33aaa3336',NULL,'{"schemaVersion":1,"integrationId":"pingdotgg/t3code","displayName":"T3 Code","integrationType":"AGENT_CLIENT","publisher":"pingdotgg","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/pingdotgg/t3code","commitSha":"3896b36e4fe103e20f0415f3fc89ebc33aaa3336"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{},"dependencies":[],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP);
);
ALTER TABLE "tool_invocations"
  ADD CONSTRAINT "tool_invocations_status_check"
  CHECK ("status" IN ('QUEUED','WAITING_APPROVAL','RUNNING','SUCCEEDED','FAILED','CANCELLED','REJECTED','QUARANTINED'));

-- Seed the ten reviewed source candidates as metadata-only DISCOVERED snapshots.
-- No archives, binaries, dependencies, credentials, or models are downloaded or executed.
INSERT INTO "integration_catalog_entries" ("id","integration_id","display_name","integration_type","publisher","source_repository_url","catalog_state","created_at","updated_at") VALUES
('ext_awesome_design_md','voltagent/awesome-design-md','awesome-design-md','DESIGN_ASSET','VoltAgent','https://github.com/VoltAgent/awesome-design-md','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_ffmpeg_skill','kajisho5/ffmpeg-skill','ffmpeg-skill','SKILL','kajisho5','https://github.com/kajisho5/ffmpeg-skill','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_blender_skills','arjun988/blender-skills','blender-skills','SKILL','arjun988','https://github.com/arjun988/blender-skills','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_last30days','mvanhorn/last30days-skill','last30days','RESEARCH_CONNECTOR','mvanhorn','https://github.com/mvanhorn/last30days-skill','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_superpowers','obra/superpowers','Superpowers','SKILL','obra','https://github.com/obra/superpowers','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_plannotator','backnotprop/plannotator','Plannotator','REVIEW_CONNECTOR','backnotprop','https://github.com/backnotprop/plannotator','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_context_mode','mksglu/context-mode','context-mode','CONTEXT_ADAPTER','mksglu','https://github.com/mksglu/context-mode','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_cli_anything','hkuds/cli-anything','CLI-Anything','TOOL_CATALOG','HKUDS','https://github.com/HKUDS/CLI-Anything','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_orca','stablyai/orca','Orca','AGENT_CLIENT','stablyai','https://github.com/stablyai/orca','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('ext_t3_code','pingdotgg/t3code','T3 Code','AGENT_CLIENT','pingdotgg','https://github.com/pingdotgg/t3code','DISCOVERED',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT INTO "integration_versions" ("id","catalog_entry_id","version","commit_sha","digest","manifest","license_evidence","review_evidence","lifecycle_state","created_at") VALUES
('extv_awesome_design_md_20261215','ext_awesome_design_md','0.0.0+snapshot.20261215','f263c872e7ca1d41581cfee762df0017ce9018cc',NULL,'{"schemaVersion":1,"integrationId":"voltagent/awesome-design-md","displayName":"awesome-design-md","integrationType":"DESIGN_ASSET","publisher":"VoltAgent","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/VoltAgent/awesome-design-md","commitSha":"f263c872e7ca1d41581cfee762df0017ce9018cc"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{},"dependencies":[],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_ffmpeg_skill_20261215','ext_ffmpeg_skill','0.0.0+snapshot.20261215','041d3f3a8ef97c76a248ea68db72eff2271f3cf9',NULL,'{"schemaVersion":1,"integrationId":"kajisho5/ffmpeg-skill","displayName":"ffmpeg-skill","integrationType":"SKILL","publisher":"kajisho5","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/kajisho5/ffmpeg-skill","commitSha":"041d3f3a8ef97c76a248ea68db72eff2271f3cf9"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{"node":">=22"},"dependencies":[{"name":"FFmpeg","kind":"EXECUTABLE","versionRange":">=6.1","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"}],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_blender_skills_20261215','ext_blender_skills','0.0.0+snapshot.20261215','7b6c2b12b00c9774d4e504f785db32ce9761f250',NULL,'{"schemaVersion":1,"integrationId":"arjun988/blender-skills","displayName":"blender-skills","integrationType":"SKILL","publisher":"arjun988","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/arjun988/blender-skills","commitSha":"7b6c2b12b00c9774d4e504f785db32ce9761f250"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{},"dependencies":[{"name":"Blender","kind":"APPLICATION","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"},{"name":"BlenderMCP","kind":"SERVICE","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"}],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_last30days_20261215','ext_last30days','0.0.0+snapshot.20261215','930df75c30e135cb812d0284cbf1a33d536b7f07',NULL,'{"schemaVersion":1,"integrationId":"mvanhorn/last30days-skill","displayName":"last30days","integrationType":"RESEARCH_CONNECTOR","publisher":"mvanhorn","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/mvanhorn/last30days-skill","commitSha":"930df75c30e135cb812d0284cbf1a33d536b7f07"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{"python":">=3.12"},"dependencies":[{"name":"Python","kind":"EXECUTABLE","versionRange":">=3.12","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"},{"name":"yt-dlp","kind":"EXECUTABLE","required":false,"provisioning":"USER_MANAGED","costClass":"FREE"},{"name":"ScrapeCreators API","kind":"API","required":false,"provisioning":"USER_MANAGED","costClass":"PAID_OR_UNKNOWN"}],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_superpowers_20261215','ext_superpowers','0.0.0+snapshot.20261215','522986dabe61efd8bee711a6ffe30df679cf6195',NULL,'{"schemaVersion":1,"integrationId":"obra/superpowers","displayName":"Superpowers","integrationType":"SKILL","publisher":"obra","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/obra/superpowers","commitSha":"522986dabe61efd8bee711a6ffe30df679cf6195"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{},"dependencies":[],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_plannotator_20261215','ext_plannotator','0.0.0+snapshot.20261215','678c9dc30ad0546df19199cea3383937c4a6e40e',NULL,'{"schemaVersion":1,"integrationId":"backnotprop/plannotator","displayName":"Plannotator","integrationType":"REVIEW_CONNECTOR","publisher":"backnotprop","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/backnotprop/plannotator","commitSha":"678c9dc30ad0546df19199cea3383937c4a6e40e"},"license":{"spdxId":"Apache-2.0 OR MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{"bun":">=1.0"},"dependencies":[{"name":"Bun","kind":"EXECUTABLE","versionRange":">=1.0","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"}],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"Apache-2.0 OR MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_context_mode_20261215','ext_context_mode','0.0.0+snapshot.20261215','610cb0cc6b76fb51f4ef68fb482e75a6d93a1580',NULL,'{"schemaVersion":1,"integrationId":"mksglu/context-mode","displayName":"context-mode","integrationType":"CONTEXT_ADAPTER","publisher":"mksglu","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/mksglu/context-mode","commitSha":"610cb0cc6b76fb51f4ef68fb482e75a6d93a1580"},"license":{"spdxId":"Elastic-2.0"},"supportedPlatforms":["linux"],"runtimeRequirements":{"node":">=24.15.0"},"dependencies":[{"name":"Node.js","kind":"EXECUTABLE","versionRange":">=24.15.0","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"}],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"Elastic-2.0","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_cli_anything_20261215','ext_cli_anything','0.0.0+snapshot.20261215','34f519533bc175d2fe287ab8316b0dd99bb9cc43',NULL,'{"schemaVersion":1,"integrationId":"hkuds/cli-anything","displayName":"CLI-Anything","integrationType":"TOOL_CATALOG","publisher":"HKUDS","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/HKUDS/CLI-Anything","commitSha":"34f519533bc175d2fe287ab8316b0dd99bb9cc43"},"license":{"spdxId":"Apache-2.0"},"supportedPlatforms":["linux"],"runtimeRequirements":{"python":">=3.10"},"dependencies":[{"name":"Python","kind":"EXECUTABLE","versionRange":">=3.10","required":true,"provisioning":"USER_MANAGED","costClass":"FREE"}],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"Apache-2.0","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_orca_20261215','ext_orca','0.0.0+snapshot.20261215','e351d873182c1ea4d997f7106b5acdf8c24af280',NULL,'{"schemaVersion":1,"integrationId":"stablyai/orca","displayName":"Orca","integrationType":"AGENT_CLIENT","publisher":"stablyai","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/stablyai/orca","commitSha":"e351d873182c1ea4d997f7106b5acdf8c24af280"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{},"dependencies":[],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP),
('extv_t3_code_20261215','ext_t3_code','0.0.0+snapshot.20261215','3896b36e4fe103e20f0415f3fc89ebc33aaa3336',NULL,'{"schemaVersion":1,"integrationId":"pingdotgg/t3code","displayName":"T3 Code","integrationType":"AGENT_CLIENT","publisher":"pingdotgg","version":"0.0.0+snapshot.20261215","source":{"repositoryUrl":"https://github.com/pingdotgg/t3code","commitSha":"3896b36e4fe103e20f0415f3fc89ebc33aaa3336"},"license":{"spdxId":"MIT"},"supportedPlatforms":["linux"],"runtimeRequirements":{},"dependencies":[],"capabilities":[],"executableEntrypoints":[],"resourceLimits":{"cpuMillis":1000,"memoryBytes":16777216,"diskBytes":1048576,"processCount":1,"wallClockMs":1000,"maxOutputBytes":1024},"dataHandling":{"dataClasses":["PUBLIC_SOURCE_METADATA"],"retention":"Catalog source metadata only; no project content collected.","telemetry":"NONE","externalDestinations":[]}}'::jsonb,'{"claimedSpdxId":"MIT","reviewState":"UNREVIEWED"}'::jsonb,'{}'::jsonb,'DISCOVERED',CURRENT_TIMESTAMP);
