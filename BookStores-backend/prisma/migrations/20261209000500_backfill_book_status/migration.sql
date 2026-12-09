UPDATE "Book" SET "status" = 'HIDDEN' WHERE "active" = false;
UPDATE "Book" SET "status" = 'OUT_OF_STOCK' WHERE "active" = true AND "stock" = 0;
