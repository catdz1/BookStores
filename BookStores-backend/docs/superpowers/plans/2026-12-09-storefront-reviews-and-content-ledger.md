# Storefront Reviews and Content Execution Ledger

## Task 1 — Backend review, contact, and ranking APIs

- Added Review and ContactMessage models with an additive PostgreSQL migration.
- Added review list/upsert/admin-delete endpoints, contact submit/admin inbox endpoints, review aggregates, and order-derived best-seller service.
- Added ranking and input-schema unit tests; initial RED confirmed the missing modules after using the local Node OS shim. GREEN: 7/7 tests passed.
- Backend lint, typecheck, and build passed. Prisma validation passed.
- Applied `20261209000200_reviews_contact_messages` to the configured local database without resetting existing data.
- Re-ran catalog seed successfully; it added deterministic sample reviews.
- API check returned eight best sellers and seeded average/count for Atomic Habits. An unauthenticated review write returned 401 when sent with the configured frontend Origin; unauthenticated admin list returned 401.

## Task 2 — Storefront rating, review, and best-seller UI

- Added star summary to cards and the detail page, public review list, authenticated review create/edit form, and an eight-book homepage best-seller shelf.
- Frontend lint, typecheck, and production build passed.

## Task 3 — Navigation and public content pages

- Added the five requested public navigation links and routes for About, Contact, Editorial listing, and article detail.
- Added four evergreen editorial articles, persistent contact form feedback, and admin review/contact inbox pages.
- Included a compact horizontally scrollable mobile nav; app-wide horizontal overflow and live browser layout remain unverified because the browser host is unavailable.
- Frontend lint, typecheck, and production build passed after the page and route changes.

## Task 4 — Seed and verification

- Seed now creates four passwordless local demo readers and twelve repeatable example reviews.
- `npm run db:deploy` and `npm run db:seed` succeeded against the configured local PostgreSQL database.
- Backend test/lint/typecheck/build and frontend lint/typecheck/build succeeded.
- Playwright CLI could not install because the npm registry request returned EACCES; CUA reported no browser host. No real-browser visual pass was possible.

## Rulings

- Ruling: Count only PLACED, PROCESSING, SHIPPED, and DELIVERED orders; exclude PENDING_PAYMENT as well as CANCELLED because an unpaid checkout is not a confirmed sale. Cost if wrong: a desired policy that counts all non-cancelled checkout attempts would yield higher sold counts.
- Ruling: Persist contact submissions and provide an admin inbox without sending email, because the project runs locally and the user requested a working form or saved success. Cost if wrong: the store owner may expect email delivery in addition to the local inbox.
- Ruling: Demo reviewers have no password credentials, because their content is seed presentation data, not real customer accounts. Cost if wrong: a developer expecting to sign in as a seeded reviewer cannot do so.

## Final review

- Fixed the fresh review's important finding: restored UTF-8 Vietnamese text in the bestseller and admin review/contact UI. The content regression check failed with the question-mark corruption and passed after the fix; frontend lint, typecheck, and production build passed afterward.
- Browser verification remained unavailable: npm registry access failed with EACCES and CUA reported that its browser host was unavailable.
