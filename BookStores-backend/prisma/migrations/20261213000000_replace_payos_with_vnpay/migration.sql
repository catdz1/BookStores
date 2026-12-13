ALTER TYPE "PaymentMethod" RENAME VALUE 'PAYOS' TO 'VNPAY';

UPDATE "SystemSetting"
SET "value" = ("value" - 'payosEnabled' - 'vietQrEnabled') || jsonb_build_object(
  'vnpayEnabled', COALESCE("value"->'vnpayEnabled', "value"->'payosEnabled', "value"->'vietQrEnabled', 'false'::jsonb)
)
WHERE "key" = 'payment'
  AND ("value" ? 'payosEnabled' OR "value" ? 'vietQrEnabled' OR "value" ? 'vnpayEnabled');
