ALTER TABLE "provider_quota_windows" ALTER COLUMN "providerModelId" DROP NOT NULL;
ALTER TABLE "provider_quota_windows" ADD COLUMN "scopeKey" TEXT;
UPDATE "provider_quota_windows"
SET "scopeKey" = 'model:' || "providerModelId";
ALTER TABLE "provider_quota_windows" ALTER COLUMN "scopeKey" SET NOT NULL;
DROP INDEX IF EXISTS "provider_quota_windows_scope_window_key";
CREATE UNIQUE INDEX "provider_quota_windows_scope_window_key"
  ON "provider_quota_windows"("tenantId", "projectId", "providerId", "credentialScopeHash", "scopeKey", "windowKind", "windowStart");
