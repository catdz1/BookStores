# Vietnamese Book Catalog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace demo-only catalog records with ten verified Vietnamese-language book editions while keeping price and inventory explicitly simulated.

**Architecture:** Keep catalog content in the existing Prisma seed script and preserve the current database schema and storefront API. Store source ISBNs and provenance in a maintenance document; archive unused demo records instead of deleting them.

**Tech Stack:** Node.js, TypeScript (`tsx`), PostgreSQL, Prisma ORM, React storefront.

**Spec:** `docs/superpowers/specs/2026-12-09-vietnamese-book-catalog-design.md`

## Global Constraints

- Seed only the ten editions listed in the approved spec as active catalog entries.
- Keep `priceVnd` and `stock` documented as simulated values.
- Do not delete demo books or records referenced by order history; set unused demo books inactive.
- Do not copy full publisher marketing blurbs or download cover files.
- Use Open Library only for exact-edition matches and low-volume lookup; otherwise use verified publisher or library bibliographic facts.
- Do not change the Prisma schema, API routes, frontend behavior, or dependencies.

## Review Focus

- **ISBN collision or typo:** seed must complete without unique-ISBN failure and each of the ten target books must have the exact ISBN in the spec.
- **Repeated seed runs:** rerunning `db:seed` must not duplicate books or categories or alter existing order history.
- **Demo records still public:** old demo-only slugs must become inactive after seeding; reused slugs must be updated to the approved edition data.
- **Edition ambiguity:** records with the same title must keep the exact edition identified by its ISBN, including contributors/translators where supplied.
- **Missing metadata or cover:** valid records without a usable cover still render with the current storefront fallback; descriptions remain short original summaries.

---

### Task 1: Replace demo seed catalog with verified Vietnamese editions

**Files:**
- Modify: `prisma/seed.ts`
- Create: `docs/catalog-sources.md`
- Modify: `docs/superpowers/plans/2026-12-09-vietnamese-book-catalog.md` (check off completed steps)

**Interfaces:**
- Consumes: Existing Prisma `category.upsert`, `book.upsert`, and `prisma.book.updateMany` APIs.
- Produces: An idempotent seed catalog with ten active book editions, current category references, simulated prices/stocks, and a source register mapping each ISBN to its bibliographic source.

- [x] **Step 1: Verify the ten exact editions and source links**

  Check each ISBN against the linked publisher/library source in the approved spec. Query Open Library at low volume by ISBN and use a record only if the returned edition matches the title and contributors; record `matched` or `not found` in `docs/catalog-sources.md`. Do not query publisher web pages in bulk or copy their marketing descriptions.

  Expected: ten title/ISBN/source rows; no ISBN duplicates; every Open Library match identifies the same edition.

- [x] **Step 2: Replace the catalog entries and make the seed idempotent**

  In `prisma/seed.ts`, keep the existing database upsert pattern. Replace the five demo catalog objects with the ten records from the spec, attach them to the existing `Văn học`, `Kinh doanh`, and `Kỹ năng sống` categories, and write concise original descriptions. Use `coverUrl: null` unless a verified exact-edition Open Library cover is available; leave the storefront's existing fallback in place. Set explicit simulated `priceVnd` and `stock` values in the seed.

  Archive unused demo-only slugs after upserting the new catalog with `active: false`: `nhung-ngay-tho-au`, `nghi-giau-va-lam-giau`, and `atomic-habits`. Do not archive reused slugs; update `cho-toi-xin-mot-ve-di-tuoi-tho` and `tam-ly-hoc-ve-tien` from their verified ISBN records.

- [x] **Step 3: Add the provenance register**

  Create `docs/catalog-sources.md` with the ten titles, exact ISBNs, publisher/library source URLs, Open Library match status, and a note that price and stock are simulated. Do not include copied cover art or full marketing text.

- [x] **Step 4: Apply the seed twice to the isolated test database**

  Run: `npm run db:seed` twice with both `DATABASE_URL` and a local-only `JWT_ACCESS_SECRET` explicitly set for the isolated smoke-test database. Do not configure or create a production admin in this seed verification.

  Expected: both runs succeed; ten selected books remain active exactly once; the three unused demo slugs are inactive; reused slugs are updated; historical COD order and its order-item snapshots remain readable.

- [x] **Step 5: Verify catalog response and storefront rendering**

  Run: API smoke checks for `/api/v1/catalog`, `/api/v1/catalog/featured`, and `/api/v1/catalog?category=...`, then load `/books` and one book detail page in the local browser.

  Expected: ten active books total, featured and category results return the expected selected records, book cards render without a cover image, and no browser/API errors occur on those pages.

- [x] **Step 6: Run repository checks and review the final diff**

  Run: `npm run lint`, `npm run typecheck`, and `npm run build` in the backend; run the same scripts in the frontend. Run `git diff --check` in both repositories and confirm `.env` files, test credentials, generated browser artifacts, and database files are not staged.

  Expected: commands pass; only the seed, source register, and plan tracking changes are present in the backend worktree; frontend has no product-code change.
