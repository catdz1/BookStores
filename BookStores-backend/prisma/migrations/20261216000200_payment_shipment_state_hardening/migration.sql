CREATE TYPE "ShipmentStatus" AS ENUM ('NOT_CREATED', 'PENDING', 'CREATED', 'FAILED');

ALTER TABLE "Order"
  ADD COLUMN "shipmentStatus" "ShipmentStatus" NOT NULL DEFAULT 'NOT_CREATED',
  ADD COLUMN "shipmentError" TEXT,
  ADD COLUMN "latePaymentAt" TIMESTAMP(3);

UPDATE "Order"
SET "shipmentStatus" = 'CREATED'
WHERE "trackingCode" IS NOT NULL AND "trackingCode" NOT LIKE 'LLM%' AND "trackingCode" NOT LIKE 'AHA%';
UPDATE "Order"
SET "shipmentStatus" = 'FAILED',
    "shipmentError" = 'Legacy synthetic tracking reference removed; create a real carrier shipment.',
    "trackingCode" = NULL
WHERE "trackingCode" LIKE 'LLM%' OR "trackingCode" LIKE 'AHA%';