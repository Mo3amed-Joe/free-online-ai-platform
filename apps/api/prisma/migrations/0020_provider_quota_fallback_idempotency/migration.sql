DROP INDEX IF EXISTS "provider_quota_reservations_tenant_request_key";
CREATE INDEX "provider_quota_reservations_tenant_request_idx"
  ON "provider_quota_reservations"("tenantId", "requestId");
