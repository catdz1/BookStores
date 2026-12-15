ALTER TABLE "Order"
  ADD COLUMN "shippingProvider" TEXT NOT NULL DEFAULT 'GHN',
  ADD COLUMN "shippingTrackingUrl" TEXT;
