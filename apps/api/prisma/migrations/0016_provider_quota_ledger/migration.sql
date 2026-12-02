CREATE TABLE "provider_quota_offers" (
  "id" TEXT NOT NULL,
  "tenantId" UUID NOT NULL,
  "providerId" TEXT NOT NULL,
  "providerModelId" TEXT NOT NULL,
  "credentialId" TEXT NOT NULL,
  "scopeKey" TEXT NOT NULL DEFAULT '_',
  "planKey" TEXT NOT NULL,
  "eligibility" TEXT NOT NULL DEFAULT 'UNKNOWN',
  "quotaUnit" TEXT NOT NULL DEFAULT 'TOKENS',
  "quotaLimit" BIGINT,
  "period" TEXT,
  "region" TEXT,
  "evidenceSource" TEXT,
  "termsUrl" TEXT,
  "verifiedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3),
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "provider_quota_offers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "provider_quota_offers_tenant_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "provider_quota_offers_provider_fkey" FOREIGN KEY ("tenantId", "providerId") REFERENCES "provider_connections"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "provider_quota_offers_model_fkey" FOREIGN KEY ("providerId", "providerModelId") REFERENCES "provider_models"("providerId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "provider_quota_offers_credential_fkey" FOREIGN KEY ("tenantId", "scopeKey", "credentialId") REFERENCES "provider_credentials"("tenantId", "scopeKey", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "provider_quota_offers_tenant_id_key" ON "provider_quota_offers"("tenantId", "id");
CREATE UNIQUE INDEX "provider_quota_offers_offer_scope_key" ON "provider_quota_offers"("tenantId", "providerId", "providerModelId", "credentialId", "planKey");
CREATE INDEX "provider_quota_offers_eligibility_idx" ON "provider_quota_offers"("tenantId", "eligibility", "enabled", "expiresAt");
CREATE INDEX "provider_quota_offers_credential_model_idx" ON "provider_quota_offers"("credentialId", "providerModelId");

CREATE TABLE "provider_quota_windows" (
  "id" TEXT NOT NULL,
  "tenantId" UUID NOT NULL,
  "offerId" TEXT NOT NULL,
  "windowKey" TEXT NOT NULL,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "resetsAt" TIMESTAMP(3) NOT NULL,
  "limitUnits" BIGINT NOT NULL,
  "usedUnits" BIGINT NOT NULL DEFAULT 0,
  "reservedUnits" BIGINT NOT NULL DEFAULT 0,
  "snapshotSource" TEXT NOT NULL DEFAULT 'INTERNAL',
  "observedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "provider_quota_windows_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "provider_quota_windows_tenant_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "provider_quota_windows_offer_fkey" FOREIGN KEY ("tenantId", "offerId") REFERENCES "provider_quota_offers"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "provider_quota_windows_nonnegative_check" CHECK ("limitUnits" >= 0 AND "usedUnits" >= 0 AND "reservedUnits" >= 0)
);
CREATE UNIQUE INDEX "provider_quota_windows_tenant_id_key" ON "provider_quota_windows"("tenantId", "id");
CREATE UNIQUE INDEX "provider_quota_windows_offer_window_key" ON "provider_quota_windows"("offerId", "windowKey");
CREATE INDEX "provider_quota_windows_reset_idx" ON "provider_quota_windows"("tenantId", "resetsAt");

CREATE TABLE "provider_quota_reservations" (
  "id" TEXT NOT NULL,
  "tenantId" UUID NOT NULL,
  "offerId" TEXT NOT NULL,
  "windowId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "userId" TEXT,
  "projectId" TEXT,
  "agentId" TEXT,
  "modelId" TEXT NOT NULL,
  "reservedUnits" BIGINT NOT NULL,
  "consumedUnits" BIGINT NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'RESERVED',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "settledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "provider_quota_reservations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "provider_quota_reservations_tenant_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "provider_quota_reservations_offer_fkey" FOREIGN KEY ("tenantId", "offerId") REFERENCES "provider_quota_offers"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "provider_quota_reservations_window_fkey" FOREIGN KEY ("tenantId", "windowId") REFERENCES "provider_quota_windows"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "provider_quota_reservations_units_check" CHECK ("reservedUnits" > 0 AND "consumedUnits" >= 0)
);
CREATE UNIQUE INDEX "provider_quota_reservations_tenant_id_key" ON "provider_quota_reservations"("tenantId", "id");
CREATE UNIQUE INDEX "provider_quota_reservations_request_key" ON "provider_quota_reservations"("tenantId", "requestId");
CREATE UNIQUE INDEX "provider_quota_reservations_idempotency_key" ON "provider_quota_reservations"("tenantId", "idempotencyKey");
CREATE INDEX "provider_quota_reservations_status_expiry_idx" ON "provider_quota_reservations"("tenantId", "status", "expiresAt");
CREATE INDEX "provider_quota_reservations_user_idx" ON "provider_quota_reservations"("tenantId", "userId", "createdAt");
CREATE INDEX "provider_quota_reservations_project_idx" ON "provider_quota_reservations"("tenantId", "projectId", "createdAt");
CREATE INDEX "provider_quota_reservations_agent_idx" ON "provider_quota_reservations"("tenantId", "agentId", "createdAt");

CREATE TABLE "provider_quota_ledger_entries" (
  "id" TEXT NOT NULL,
  "tenantId" UUID NOT NULL,
  "offerId" TEXT NOT NULL,
  "windowId" TEXT NOT NULL,
  "reservationId" TEXT,
  "requestId" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "entryType" TEXT NOT NULL,
  "units" BIGINT NOT NULL,
  "inputTokens" INTEGER,
  "outputTokens" INTEGER,
  "providerRequestId" TEXT,
  "source" TEXT NOT NULL DEFAULT 'INTERNAL',
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "provider_quota_ledger_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "provider_quota_ledger_entries_tenant_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "provider_quota_ledger_entries_offer_fkey" FOREIGN KEY ("tenantId", "offerId") REFERENCES "provider_quota_offers"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "provider_quota_ledger_entries_window_fkey" FOREIGN KEY ("tenantId", "windowId") REFERENCES "provider_quota_windows"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "provider_quota_ledger_entries_reservation_fkey" FOREIGN KEY ("tenantId", "reservationId") REFERENCES "provider_quota_reservations"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "provider_quota_ledger_entries_idempotency_key" ON "provider_quota_ledger_entries"("tenantId", "idempotencyKey");
CREATE INDEX "provider_quota_ledger_entries_request_idx" ON "provider_quota_ledger_entries"("tenantId", "requestId", "createdAt");
CREATE INDEX "provider_quota_ledger_entries_offer_idx" ON "provider_quota_ledger_entries"("tenantId", "offerId", "createdAt");
CREATE INDEX "provider_quota_ledger_entries_provider_request_idx" ON "provider_quota_ledger_entries"("providerRequestId");
