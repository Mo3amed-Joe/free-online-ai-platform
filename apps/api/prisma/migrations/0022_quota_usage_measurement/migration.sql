ALTER TABLE "provider_quota_reservations"
  ADD COLUMN "usageMeasurement" TEXT;

ALTER TABLE "provider_quota_reservations"
  ADD CONSTRAINT "provider_quota_reservations_usage_measurement_check"
  CHECK ("usageMeasurement" IS NULL OR "usageMeasurement" IN ('PROVIDER_REPORTED', 'ESTIMATED'));
