-- Closes a gap found by running the migrations against a real PostgreSQL: the six local-runtime tables from 0005 carried
-- tenant_id but had no row-level security. Additive policy change only; no data is touched.
-- Two lookups happen before a tenant is known (a device presenting its pairing code or its device token). They are allowed
-- through a SELECT-only policy that matches the SHA-256 hash the caller sets for the current transaction (app.lookup_hash).
ALTER TABLE "device_pairings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "device_pairings" FORCE ROW LEVEL SECURITY;
CREATE POLICY device_pairings_tenant_isolation ON "device_pairings"
  USING ("tenant_id"::text = current_setting('app.tenant_id', true))
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true));
CREATE POLICY device_pairings_hash_lookup ON "device_pairings" FOR SELECT
  USING ("code_hash" = current_setting('app.lookup_hash', true) AND current_setting('app.lookup_hash', true) <> '');

ALTER TABLE "runtime_devices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "runtime_devices" FORCE ROW LEVEL SECURITY;
CREATE POLICY runtime_devices_tenant_isolation ON "runtime_devices"
  USING ("tenant_id"::text = current_setting('app.tenant_id', true))
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true));
CREATE POLICY runtime_devices_hash_lookup ON "runtime_devices" FOR SELECT
  USING ("token_hash" = current_setting('app.lookup_hash', true) AND current_setting('app.lookup_hash', true) <> '');

ALTER TABLE "device_project_grants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "device_project_grants" FORCE ROW LEVEL SECURITY;
CREATE POLICY device_project_grants_tenant_isolation ON "device_project_grants"
  USING ("tenant_id"::text = current_setting('app.tenant_id', true))
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true));

ALTER TABLE "local_runtime_workspaces" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "local_runtime_workspaces" FORCE ROW LEVEL SECURITY;
CREATE POLICY local_runtime_workspaces_tenant_isolation ON "local_runtime_workspaces"
  USING ("tenant_id"::text = current_setting('app.tenant_id', true))
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true));

ALTER TABLE "runtime_jobs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "runtime_jobs" FORCE ROW LEVEL SECURITY;
CREATE POLICY runtime_jobs_tenant_isolation ON "runtime_jobs"
  USING ("tenant_id"::text = current_setting('app.tenant_id', true))
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true));

ALTER TABLE "runtime_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "runtime_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY runtime_logs_tenant_isolation ON "runtime_logs"
  USING ("tenant_id"::text = current_setting('app.tenant_id', true))
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true));
