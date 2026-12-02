ALTER TABLE "workflow_runs"
  ADD COLUMN "lease_owner" TEXT,
  ADD COLUMN "lease_expires_at" TIMESTAMP(3),
  ADD COLUMN "lease_fencing_token" BIGINT NOT NULL DEFAULT 0;

CREATE INDEX "workflow_runs_status_lease_expires_at_idx"
  ON "workflow_runs"("status", "lease_expires_at");
