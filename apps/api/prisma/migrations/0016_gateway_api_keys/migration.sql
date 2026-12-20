-- Project-scoped API keys for the OpenAI/Anthropic-compatible endpoints.
-- Only the SHA-256 hash of the secret is stored; the secret is shown once at creation.
-- Rollback: DROP TABLE "gateway_api_keys";
CREATE TABLE "gateway_api_keys" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "projectId" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "keyPrefix" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "gateway_api_keys_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "gateway_api_keys_keyHash_key" ON "gateway_api_keys"("keyHash");
CREATE INDEX "gateway_api_keys_tenantId_projectId_revokedAt_idx" ON "gateway_api_keys"("tenantId", "projectId", "revokedAt");

ALTER TABLE "gateway_api_keys" ADD CONSTRAINT "gateway_api_keys_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "gateway_api_keys" ADD CONSTRAINT "gateway_api_keys_project_fkey"
  FOREIGN KEY ("tenantId", "projectId") REFERENCES "project_workspaces"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "gateway_api_keys" ADD CONSTRAINT "gateway_api_keys_user_fkey"
  FOREIGN KEY ("tenantId", "userId") REFERENCES "users"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "gateway_api_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "gateway_api_keys" FORCE ROW LEVEL SECURITY;
CREATE POLICY gateway_api_keys_tenant_scope ON "gateway_api_keys"
  USING ("tenantId"::text = current_setting('app.tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.tenant_id', true));
