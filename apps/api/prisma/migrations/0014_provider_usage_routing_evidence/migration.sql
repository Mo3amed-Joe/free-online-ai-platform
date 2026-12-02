-- Persist sanitized gateway route evidence with the single logical provider usage row.
-- This is additive and preserves all existing usage records.
ALTER TABLE "provider_usage"
  ADD COLUMN "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb;
