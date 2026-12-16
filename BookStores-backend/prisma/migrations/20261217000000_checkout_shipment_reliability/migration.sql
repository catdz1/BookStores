ALTER TABLE "Order"
ADD COLUMN "idempotencyHash" TEXT,
ADD COLUMN "shipmentAttemptedAt" TIMESTAMP(3);

CREATE INDEX "Order_shipmentStatus_shipmentAttemptedAt_idx"
ON "Order"("shipmentStatus", "shipmentAttemptedAt");
