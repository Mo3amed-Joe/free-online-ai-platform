-- Durable quota ledger foundation. Counters are split by credential fingerprint,
-- model offer, project and provider-reported window; raw API keys are never stored.
CREATE TABLE "provider_quota_windows" (
  "id" TEXT NOT NULL,
  "tenantId" UUID NOT NULL,
  "projectId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "providerModelId" TEXT NOT NULL,
  "credentialScopeHash" TEXT NOT NULL,
  "windowKind" TEXT NOT NULL,
  "windowStart" TIMESTAMP(3) NOT NULL,
  "windowEnd" TIMESTAMP(3) NOT NULL,
  "source" TEXT NOT NULL,
  "requestLimit" INTEGER,
  "tokenLimit" BIGINT,
  "requestsReserved" INTEGER NOT NULL DEFAULT 0,
  "tokensReserved" BIGINT NOT NULL DEFAULT 0,
  "requestsConsumed" INTEGER NOT NULL DEFAULT 0,
  "tokensConsumed" BIGINT NOT NULL DEFAULT 0,
  "observedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "provider_quota_windows_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "provider_quota_windows_nonnegative_check" CHECK (
    "requestsReserved" >= 0 AND "tokensReserved" >= 0 AND
    "requestsConsumed" >= 0 AND "tokensConsumed" >= 0 AND
    ("requestLimit" IS NULL OR "requestLimit" >= 0) AND
    ("tokenLimit" IS NULL OR "tokenLimit" >= 0) AND
    "windowEnd" > "windowStart"
  )
);
CREATE UNIQUE INDEX "provider_quota_windows_scope_window_key"
  ON "provider_quota_windows"("tenantId","projectId","providerModelId","credentialScopeHash","windowKind","windowStart");
CREATE INDEX "provider_quota_windows_tenant_project_model_end_idx"
  ON "provider_quota_windows"("tenantId","projectId","providerModelId","windowEnd");
CREATE INDEX "provider_quota_windows_provider_model_credential_idx"
  ON "provider_quota_windows"("providerId","providerModelId","credentialScopeHash");

CREATE TABLE "provider_quota_reservations" (
  "id" TEXT NOT NULL,
  "tenantId" UUID NOT NULL,
  "projectId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "providerModelId" TEXT NOT NULL,
  "credentialScopeHash" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'RESERVED',
  "reservedInputTokens" INTEGER NOT NULL DEFAULT 0,
  "reservedOutputTokens" INTEGER NOT NULL DEFAULT 0,
  "actualInputTokens" INTEGER,
  "actualOutputTokens" INTEGER,
  "windowIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "settledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "provider_quota_reservations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "provider_quota_reservations_status_check" CHECK ("status" IN ('RESERVED','SETTLED','RELEASED','EXPIRED')),
  CONSTRAINT "provider_quota_reservations_tokens_check" CHECK (
    "reservedInputTokens" >= 0 AND "reservedOutputTokens" >= 0 AND
    ("actualInputTokens" IS NULL OR "actualInputTokens" >= 0) AND
    ("actualOutputTokens" IS NULL OR "actualOutputTokens" >= 0)
  )
);
CREATE UNIQUE INDEX "provider_quota_reservations_tenant_idempotency_key"
  ON "provider_quota_reservations"("tenantId","idempotencyKey");
CREATE UNIQUE INDEX "provider_quota_reservations_tenant_request_key"
  ON "provider_quota_reservations"("tenantId","requestId");
CREATE INDEX "provider_quota_reservations_tenant_project_status_expiry_idx"
  ON "provider_quota_reservations"("tenantId","projectId","status","expiresAt");
CREATE INDEX "provider_quota_reservations_provider_model_credential_created_idx"
  ON "provider_quota_reservations"("providerId","providerModelId","credentialScopeHash","createdAt");

CREATE TABLE "provider_quota_snapshots" (
  "id" TEXT NOT NULL,
  "tenantId" UUID NOT NULL,
  "projectId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "providerModelId" TEXT NOT NULL,
  "credentialScopeHash" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "snapshot" JSONB NOT NULL,
  "observedAt" TIMESTAMP(3) NOT NULL,
  "expiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "provider_quota_snapshots_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "provider_quota_snapshots_tenant_project_model_observed_idx"
  ON "provider_quota_snapshots"("tenantId","projectId","providerModelId","observedAt");
CREATE INDEX "provider_quota_snapshots_provider_model_credential_observed_idx"
  ON "provider_quota_snapshots"("providerId","providerModelId","credentialScopeHash","observedAt");

-- Preserve tenant/project/model isolation with composite foreign keys.
ALTER TABLE "provider_quota_windows"
  ADD CONSTRAINT "provider_quota_windows_tenant_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "provider_quota_windows_project_fkey"
    FOREIGN KEY ("tenantId","projectId") REFERENCES "project_workspaces"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "provider_quota_windows_model_fkey"
    FOREIGN KEY ("providerId","providerModelId") REFERENCES "provider_models"("providerId","id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "provider_quota_reservations"
  ADD CONSTRAINT "provider_quota_reservations_tenant_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "provider_quota_reservations_project_fkey"
    FOREIGN KEY ("tenantId","projectId") REFERENCES "project_workspaces"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "provider_quota_reservations_model_fkey"
    FOREIGN KEY ("providerId","providerModelId") REFERENCES "provider_models"("providerId","id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "provider_quota_snapshots"
  ADD CONSTRAINT "provider_quota_snapshots_tenant_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "provider_quota_snapshots_project_fkey"
    FOREIGN KEY ("tenantId","projectId") REFERENCES "project_workspaces"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "provider_quota_snapshots_model_fkey"
    FOREIGN KEY ("providerId","providerModelId") REFERENCES "provider_models"("providerId","id") ON DELETE CASCADE ON UPDATE CASCADE;
