-- Project-scoped API tokens for the /p/{projectId}/v1/* compatibility endpoints.
-- Additive only. Only a SHA-256 hash of the token is stored; the token is shown once at creation.
CREATE TABLE "project_api_tokens" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "token_prefix" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "last_used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "project_api_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "project_api_tokens_token_hash_key" ON "project_api_tokens"("token_hash");
CREATE INDEX "project_api_tokens_tenant_id_project_id_idx" ON "project_api_tokens"("tenant_id", "project_id");

ALTER TABLE "project_api_tokens" ADD CONSTRAINT "project_api_tokens_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_api_tokens" ADD CONSTRAINT "project_api_tokens_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_api_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_api_tokens" FORCE ROW LEVEL SECURITY;
CREATE POLICY project_api_tokens_tenant_isolation ON "project_api_tokens"
  USING ("tenant_id"::text = current_setting('app.tenant_id', true))
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true));
