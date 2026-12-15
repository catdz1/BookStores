ALTER TABLE "Address"
  ADD COLUMN "provinceId" INTEGER,
  ADD COLUMN "districtId" INTEGER,
  ADD COLUMN "wardCode" TEXT;

ALTER TABLE "Order"
  ADD COLUMN "provinceId" INTEGER,
  ADD COLUMN "districtId" INTEGER,
  ADD COLUMN "wardCode" TEXT;
