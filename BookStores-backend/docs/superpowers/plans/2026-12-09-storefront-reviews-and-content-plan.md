# Storefront Reviews and Content Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Add public content routes, persistent reviews and contact requests, and an order-backed best-seller shelf to BookStores.

**Architecture:** Extend the existing Prisma API with Review and ContactMessage models. Add catalog aggregates and a deterministic ranking helper, then expose the data through the existing Express/React Query patterns. Build new public pages and add admin screens for review moderation and contact requests.

**Tech Stack:** React, TypeScript, React Router, TanStack Query, Tailwind, Lucide, Express, Zod, Prisma, PostgreSQL, `node:test` through `tsx`.

**Spec:** `docs/superpowers/specs/2026-12-09-storefront-reviews-and-content-design.md`

## Global Constraints

- Review eligibility is any authenticated user; one review per book per user.
- Ratings are integers from 1 through 5; comments are non-empty and length-limited.
- Only the review author can edit it; admins can delete any review.
- Sales counts include PLACED, PROCESSING, SHIPPED, and DELIVERED; exclude PENDING_PAYMENT and CANCELLED.
- Fill up to eight best-seller slots with distinct books ranked by average rating, featured flag, and recency; never fabricate sold counts.
- Contact form success is shown only after persistent API submission succeeds.
- Database changes are additive and must not reset existing local data.
- Do not expose or modify `.env` secrets.

## Review Focus

- Anonymous review writes and one-user-per-book uniqueness — test route/service authorization and upsert behavior.
- Cross-user edits and admin deletions — test owner checks and admin route protection.
- Reviews with zero entries or equal ratings — test zero average/count and stable rounding.
- Empty/partial sales history — test exact sold ordering, exclusion of canceled/pending orders, and distinct fallback filling.
- Contact validation and persistence failures — test rejected inputs and success only after storage.
- Narrow viewport navigation and long article/comment text — verify layout does not create page-level horizontal scroll and forms remain keyboard accessible.

---

### Task 1: Backend review, contact, and ranking APIs

**Files:**
- Modify `prisma/schema.prisma`
- Create additive migration under `prisma/migrations/`
- Create review, contact, and catalog ranking services/routes/schemas
- Modify `src/modules/catalog/catalog.controller.ts` and `catalog.service.ts`
- Modify `src/app.ts`
- Create unit tests for ranking and validation; add backend `test` script

- [x] Write ranking and validation tests first; run and confirm the expected failures.
- [x] Add Review and ContactMessage models with unique/relation/index constraints.
- [x] Implement review listing/upsert/owner edit/admin list-delete with Zod validation.
- [x] Add average rating/count to catalog list, featured, best-seller, and detail responses.
- [x] Implement eligible sold aggregation and rating/featured/recency fallback to eight distinct active books.
- [x] Add persistent contact submission and an admin inbox endpoint.
- [x] Generate Prisma client, run tests, lint, typecheck, and build.

### Task 2: Storefront rating, review, and best-seller UI

**Files:**
- Modify `BookStores-frontend/src/types.ts` and `src/features/api.ts`
- Modify `src/components/catalog/book-card.tsx`
- Modify `src/pages/storefront.tsx`
- Create focused star summary/review form components

- [x] Add frontend models and API methods for catalog metrics, reviews, and best sellers.
- [x] Add accessible star summaries to cards and book details.
- [x] Add review list and login-aware create/edit form with validation and query invalidation.
- [x] Add the eight-book best-seller shelf to the home page with loading, error, and no-catalog states.
- [x] Run frontend lint, typecheck, and production build.

### Task 3: Navigation and public content pages

**Files:**
- Modify `src/components/layout/site-header.tsx` and `src/App.tsx`
- Create About, Contact, Editorial listing/detail pages and editorial data
- Modify admin navigation/pages for reviews and contact inbox

- [x] Replace navbar links and keep all public links reachable on mobile.
- [x] Add About page and four editorial entries with working detail routes.
- [x] Build accessible contact form connected to persistent API and success/error states.
- [x] Add admin review moderation and contact inbox views.
- [x] Run frontend lint, typecheck, and production build.

### Task 4: Seed and end-to-end verification

**Files:**
- Modify `BookStores-backend/prisma/seed.ts`

- [x] Seed deterministic demo-only reviewers and representative reviews using compound upsert.
- [x] Confirm migrations and Prisma generation without connecting through or printing secret values.
- [x] Run backend tests/lint/typecheck/build and frontend lint/typecheck/build.
- [x] Review git diff and confirm `.env` and `.env.example` were not changed.
