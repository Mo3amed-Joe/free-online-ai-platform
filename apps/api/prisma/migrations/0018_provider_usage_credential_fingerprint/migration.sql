ALTER TABLE "provider_usage" ADD COLUMN "credentialScopeHash" TEXT;
CREATE INDEX "provider_usage_credential_scope_created_idx"
  ON "provider_usage"("tenantId", "providerId", "credentialScopeHash", "createdAt");
