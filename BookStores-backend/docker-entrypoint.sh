#!/bin/sh
set -eu

npx prisma migrate deploy

# The seed uses upserts. Skip it after bootstrap so restarts do not reset the
# seeded administrator's password or overwrite locally adjusted inventory.
if node --input-type=module -e '
  import { Client } from "pg";
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    const email = (process.env.BOOTSTRAP_ADMIN_EMAIL || "admin@example.com").trim().toLowerCase();
    const result = await client.query("SELECT 1 FROM \"User\" WHERE lower(\"email\") = $1 LIMIT 1", [email]);
    process.exitCode = result.rowCount ? 0 : 1;
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => undefined);
  }
'; then
  echo "Bootstrap account exists; skipping seed."
else
  npx prisma db seed
fi

exec node dist/src/server.js
