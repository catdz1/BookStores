# Hiệu Sách Văn Chương: Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Persist the new literary bookstore catalog and expose book discovery, wishlist, newsletter, and editorial APIs.

**Architecture:** Extend the current Prisma schema, add focused Express modules for wishlist/newsletter/editorial, and extend the catalog service while preserving existing route compatibility. Replace seed contents with deterministic catalog and sample content, then reset only the verified local development database.

**Tech Stack:** Node.js, Express, TypeScript, Prisma ORM, PostgreSQL, Zod, node:test.

**Spec:** [2026-12-09-literary-store-api-design.md](../specs/2026-12-09-literary-store-api-design.md)

## Global Constraints

- Keep secrets in ignored `.env`; bootstrap admin only from `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD`.
- Require JWT authentication for both wishlist routes.
- Keep newsletter registration idempotent and avoid exposing whether an address already existed.
- Do not allow catalog filters to bypass `active` book/category conditions.
- Reset only database `bookstores_dev` after target verification.

## Review Focus

- Combined filters and all sort keys must compose without dropping existing pagination or review metrics.
- Invalid prices, rating bounds, sort values, emails, and slugs must fail safely.
- Wishlist toggling must be scoped to the authenticated user and active books.
- Repeated newsletter subscriptions and repeated seed runs must remain safe.
- Editorial featured references may point to missing/inactive books; responses should omit unresolved books without failing the whole endpoint.

---

### Task 1: Schema and migration

**Files:**
- Modify `prisma/schema.prisma`
- Create Prisma migration through `prisma migrate dev`
- Test Prisma validation and migration generation

- [x] Add Book language/format/year, Wishlist, NewsletterSubscriber, and EditorialPost models/relations.
- [x] Validate schema and generate a migration. `migrate dev` could not create a shadow database for this DB user, so the SQL migration was generated from the configured database with `prisma migrate diff`.

### Task 2: Catalog filters

**Files:**
- Modify `src/modules/catalog/catalog.schemas.ts`
- Modify `src/modules/catalog/catalog.service.ts`
- Modify `src/modules/catalog/catalog.controller.ts` and `catalog.routes.ts`
- Test `src/modules/catalog/catalog.service.test.ts`

- [x] Add failing tests for filter parsing, composed where clauses, rating filters, and sorting.
- [x] Implement filter query semantics and `/api/v1/books` alias.
- [x] Run catalog tests.

### Task 3: Wishlist and newsletter APIs

**Files:**
- Create `src/modules/wishlist/*`
- Create `src/modules/newsletter/*`
- Modify `src/app.ts`
- Test module schemas and route/service behavior.

- [x] Add failing tests for authenticated wishlist toggle behavior and normalized valid email/idempotent newsletter behavior.
- [x] Implement handlers and register routes.
- [x] Run focused tests and database-backed toggle/subscription checks.

### Task 4: Editorial API

**Files:**
- Create `src/modules/editorial/*`
- Modify `src/app.ts`
- Test category filtering, featured selection, and mentioned-book resolution.

- [x] Add failing tests for editorial list/detail behavior.
- [x] Implement persistent queries and related-book payloads.
- [x] Run focused tests and verify list/detail HTTP responses.

### Task 5: Seed and reset

**Files:**
- Replace `prisma/seed.ts`
- Modify relevant tests/scripts if required

- [x] Seed exactly four requested categories, 32 books, 16 reviews, seven editorial posts (one featured), and environment-configured admin.
- [x] Generate the migration, re-confirm `bookstores_dev`, reset and seed that database. Prisma reset did not invoke seed in this run, so `prisma db seed` was run after reset.
- [x] Verify exact record/category counts and referenced editorial books.

### Task 6: Full verification

**Files:**
- Modify `package.json` test script if needed

- [x] Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`.
- [x] Confirm API health and key endpoints against seeded local PostgreSQL.
