# BookStores Commerce Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver two independently runnable and deployable GitHub repositories for a commercial-grade Vietnamese bookstore: React storefront/admin and Express API with PostgreSQL, Prisma, COD, and PayOS.

**Architecture:** Keep frontend and backend as separate repositories under the BookStores workspace. The backend is a modular, versioned Express API and source of truth for catalog, identity, stock, pricing, orders, and payment state; the frontend consumes it through a credentialed Axios client and separates server state from UI state.

**Tech Stack:** React, TypeScript, Vite, Tailwind CSS, Shadcn/UI, Lucide, React Router, TanStack Query, Zustand, Axios, React Hook Form, Zod; Node.js, Express, TypeScript/tsx, Helmet, CORS, Express Rate Limit, JWT HttpOnly cookies, bcryptjs, Google OAuth, PostgreSQL, Prisma, Multer, Cloudinary, PayOS, COD, Resend.

**Spec:** `docs/superpowers/specs/2026-12-08-bookstores-commerce-design.md`

## Global Constraints

- Use separate frontend and backend repositories named `BookStores-frontend` and `BookStores-backend`; push both to GitHub after implementation is complete.
- Use Vietnamese locale (`vi-VN`) and VND; all secrets stay in environment variables and out of Git.
- The API is authoritative for prices, promotion eligibility, shipping, inventory, and order totals.
- PayOS payment state changes only from a verified provider webhook; webhook processing and commerce state transitions are idempotent.
- Admin permissions are enforced by backend middleware; UI route protection is supplementary.
- Provide `.env.example`, local setup/run instructions, and deployment instructions for both repositories; do not deploy to production.
- No payment-card data is stored. No shipping carrier purchase/rate integration is included.

## Review Focus

- Forged client totals, discounts, or stock quantities must not affect orders; owned by Backend checkout and order services.
- Duplicate or invalid PayOS callbacks must not double-pay, double-decrement stock, or revive cancelled orders; owned by Backend payment integration.
- Cross-origin cookie authentication and logout must behave correctly with separate frontend/backend origins; owned by Backend auth and Frontend API setup.
- Customers must not read or cancel another customer's order, and non-admins must not call admin operations; owned by Backend auth/authorization and order services.
- Invalid, oversized, or failed image/email provider operations must not corrupt catalog/order data or leak secrets; owned by Backend media/mail integration.

---

## File Structure

Create two independent project roots within `BookStores/`:

- `BookStores-frontend/`: Vite application, UI, API client, forms, routing, frontend configuration, CI, and user documentation.
- `BookStores-backend/`: Express API, Prisma schema/migrations/seed, Docker Compose database, provider integrations, backend configuration, CI, and API documentation.
- `docs/superpowers/specs/`: approved product design.
- `docs/superpowers/plans/`: this implementation plan.

### Task 1: Bootstrap the independent repositories

**Files:**
- Create: `BookStores-frontend/package.json`, `BookStores-frontend/vite.config.ts`, `BookStores-frontend/tsconfig*.json`, `BookStores-frontend/src/main.tsx`, `BookStores-frontend/src/App.tsx`, `BookStores-frontend/src/index.css`, `BookStores-frontend/.gitignore`
- Create: `BookStores-backend/package.json`, `BookStores-backend/tsconfig.json`, `BookStores-backend/src/server.ts`, `BookStores-backend/src/app.ts`, `BookStores-backend/.gitignore`
- Create: `BookStores-frontend/.github/workflows/ci.yml`, `BookStores-backend/.github/workflows/ci.yml`
- Initialize: independent Git repositories in each project root.

**Interfaces:**
- Frontend exports the app entry point and a typed `src/lib/api-client.ts` Axios instance configured from `VITE_API_BASE_URL` with credentials.
- Backend exports the Express app from `src/app.ts` and starts it from `src/server.ts` using validated `PORT` configuration.

- [ ] Scaffold each app independently with the requested React/Vite and Express/tsx stacks, scripts for development, build, typecheck, and lint, and baseline CI workflows.
- [ ] Configure TypeScript strict mode, frontend styling primitives, Shadcn/UI setup, Lucide, and the credentialed API client; configure backend JSON parsing, `/api/v1/health`, and consistent error responses.
- [ ] Initialize separate Git histories and confirm each repository ignores secrets, dependency folders, builds, and local environment files.

### Task 2: Backend configuration, database, and domain model

**Files:**
- Create: `BookStores-backend/.env.example`, `BookStores-backend/docker-compose.yml`
- Create: `BookStores-backend/prisma/schema.prisma`, `BookStores-backend/prisma/seed.ts`
- Create: `BookStores-backend/src/config/env.ts`, `BookStores-backend/src/lib/prisma.ts`
- Create: `BookStores-backend/src/modules/{users,catalog,cart,orders,payments,promotions}/` model/service/type files as needed.

**Interfaces:**
- `env.ts` exports validated `env` configuration including database, cookie/JWT, frontend origin, Google, PayOS, Cloudinary, and Resend values.
- Prisma models cover users/roles, addresses, categories, books, carts/items, promotions/redemptions, orders/items, payments, and password-reset tokens.

- [ ] Define relational constraints, unique keys, indexes, money as integer VND, order item snapshots, payment/order state enums, and timestamps in Prisma.
- [ ] Add a deterministic seed with Vietnamese sample categories/books and a securely configured initial admin; do not hard-code a reusable password.
- [ ] Add Docker Compose for local PostgreSQL and backend scripts for migrations, seed, and database generation.

### Task 3: Authentication, accounts, and authorization API

**Files:**
- Create: `BookStores-backend/src/modules/auth/{auth.routes.ts,auth.controller.ts,auth.service.ts,auth.schemas.ts}`
- Create: `BookStores-backend/src/modules/users/{users.routes.ts,users.controller.ts,users.service.ts,users.schemas.ts}`
- Create: `BookStores-backend/src/middleware/{verify-token.ts,require-admin.ts,auth-rate-limit.ts}`
- Modify: `BookStores-backend/src/app.ts`

**Interfaces:**
- `verifyToken(req,res,next)` resolves the authenticated user from the signed HttpOnly session cookie.
- `requireAdmin(req,res,next)` permits only active admin users.
- Auth routes implement register, login, logout, current session, Google login, and password reset request/consume; user routes implement profile and address management.

- [ ] Hash passwords with bcryptjs; set, clear, and validate HttpOnly, SameSite cookies with Secure enabled in production; limit auth endpoints.
- [ ] Verify Google credentials on the server, normalize identities, and avoid silently granting privileges to an existing account.
- [ ] Use expiring, single-use password-reset tokens and Resend; return generic reset-request responses to avoid account enumeration.
- [ ] Apply ownership checks and Zod request validation to profile/address operations.

### Task 4: Catalog, promotions, and media/mail services

**Files:**
- Create: `BookStores-backend/src/modules/catalog/{catalog.routes.ts,catalog.controller.ts,catalog.service.ts,catalog.schemas.ts}`
- Create: `BookStores-backend/src/modules/promotions/{promotions.routes.ts,promotions.controller.ts,promotions.service.ts,promotions.schemas.ts}`
- Create: `BookStores-backend/src/modules/uploads/{uploads.routes.ts,uploads.service.ts}`
- Create: `BookStores-backend/src/services/{cloudinary.service.ts,resend.service.ts}`
- Modify: `BookStores-backend/src/app.ts`

**Interfaces:**
- Catalog service provides paginated/search/filter/sort public listing, detail, related books, and admin create/update/archive/stock operations.
- Promotion service validates date window, usage limits, minimum subtotal, and discount limits before returning a calculated discount.
- Upload service accepts constrained image files through Multer and returns Cloudinary asset metadata; email service exposes typed transactional email functions.

- [ ] Implement public catalog routes and admin-only catalog/category/pricing/stock routes with Zod validation and safe pagination.
- [ ] Implement admin promotion lifecycle and a shared server-side eligibility calculation used by checkout.
- [ ] Enforce upload MIME/size limits and provider configuration checks; keep failed uploads from partially updating book records.
- [ ] Add Resend templates/functions for password reset and order lifecycle notices; provider errors must not roll back durable order state.

### Task 5: Cart, checkout, orders, and payment lifecycle

**Files:**
- Create: `BookStores-backend/src/modules/cart/{cart.routes.ts,cart.controller.ts,cart.service.ts,cart.schemas.ts}`
- Create: `BookStores-backend/src/modules/orders/{orders.routes.ts,orders.controller.ts,orders.service.ts,orders.schemas.ts}`
- Create: `BookStores-backend/src/modules/payments/{payments.routes.ts,payments.controller.ts,payments.service.ts,payos.service.ts}`
- Create: `BookStores-backend/src/jobs/expire-pending-payments.ts`
- Modify: `BookStores-backend/src/app.ts`, `BookStores-backend/src/server.ts`

**Interfaces:**
- Cart API supports guest-independent authenticated cart operations; frontend guest cart merges through a validated cart sync endpoint.
- `createOrder(userId, checkoutInput)` recalculates prices, promotion, shipping, and stock in a database transaction and returns the persisted order plus payment action.
- Order APIs return only the owning customer's orders; admin APIs expose search and allowed fulfillment/payment transitions.
- Payment webhook handler verifies PayOS signature and processes each provider reference idempotently.

- [ ] Add guest-to-account cart merge behavior with stock validation and quantity limits.
- [ ] Implement checkout for COD and PayOS with atomic stock reservation/order creation, immutable item snapshots, configured shipping, and server-calculated totals.
- [ ] Implement order history/detail/cancel rules, admin order search and fulfillment transitions, and COD collection recording.
- [ ] Verify PayOS callbacks, prevent duplicate state transitions, and release reservations on failed/expired payments using a configurable cleanup job.
- [ ] Queue/send order confirmation and status emails without compromising committed order/payment state.

### Task 6: Frontend storefront, search, and book detail

**Files:**
- Create: `BookStores-frontend/src/routes/`, `BookStores-frontend/src/features/catalog/`, `BookStores-frontend/src/components/layout/`, `BookStores-frontend/src/lib/{api-client.ts,query-client.ts}`
- Create: `BookStores-frontend/src/components/ui/` Shadcn/UI components used by the product flows.
- Modify: `BookStores-frontend/src/App.tsx`, `BookStores-frontend/src/index.css`

**Interfaces:**
- Catalog hooks use TanStack Query and typed catalog API responses.
- Routes include home, category/search results, and book detail with query-string-driven filter/sort/page state.

- [ ] Build responsive Vietnamese storefront navigation, featured/new/popular sections, category browse, search/filter/sort/pagination, and book detail/related items.
- [ ] Implement loading, empty, API error, unavailable, and out-of-stock states using accessible Shadcn/UI primitives and Lucide icons.
- [ ] Use VND formatting and consistent book imagery/layout across cards and detail pages.

### Task 7: Frontend authentication, cart, checkout, and customer account

**Files:**
- Create: `BookStores-frontend/src/features/{auth,cart,checkout,account,orders}/`
- Create: `BookStores-frontend/src/components/ProtectedRoute.tsx`
- Modify: `BookStores-frontend/src/App.tsx`, `BookStores-frontend/src/lib/api-client.ts`

**Interfaces:**
- Zustand stores guest cart state; TanStack Query owns authenticated account/cart/order server state.
- `ProtectedRoute` checks session state and role, preserving the intended destination after sign-in.
- React Hook Form forms use Zod schemas and submit through typed Axios calls.

- [ ] Implement registration/login/logout/Google login/password reset and session restoration with credentialed requests.
- [ ] Implement guest cart persistence, login merge, quantity updates, promotion entry, address selection, shipping, and server quote refresh at checkout.
- [ ] Implement COD/PayOS order submission, payment return status display, account/address management, order history/detail, and allowed cancellation.
- [ ] Display payment status from the API; never infer paid status from the redirect URL.

### Task 8: Frontend administration and commerce operations

**Files:**
- Create: `BookStores-frontend/src/features/admin/{dashboard,catalog,inventory,orders,promotions}/`
- Modify: `BookStores-frontend/src/App.tsx`, `BookStores-frontend/src/components/ProtectedRoute.tsx`

**Interfaces:**
- Admin pages consume the protected admin API through feature hooks and invalidate relevant TanStack Query caches after mutations.
- Upload forms use multipart requests and display Cloudinary-backed image previews.

- [ ] Implement role-gated admin navigation and responsive dashboard for catalog, categories, images, pricing, inventory, promotions, and orders.
- [ ] Show fulfillment/payment state clearly and only expose transitions allowed by the API.
- [ ] Ensure mutation errors are actionable and confirm destructive/archive actions.

### Task 9: Documentation, deploy readiness, and GitHub handoff

**Files:**
- Create: `BookStores-frontend/README.md`, `BookStores-backend/README.md`
- Create: `BookStores-frontend/.env.example`, `BookStores-backend/.env.example`
- Create: `BookStores-backend/docs/api.md`, `BookStores-backend/docs/deployment.md`, `BookStores-frontend/docs/deployment.md`
- Modify: each repository's CI workflow and `.gitignore`.

**Interfaces:**
- Each README documents prerequisites, environment setup, local run, and build commands.
- Deployment guides document frontend/backend origin and cookie requirements, PostgreSQL migrations, webhook URL/configuration, and provider setup without requiring a specific hosting vendor.

- [ ] Document all environment variables, optional provider behavior, local Postgres setup, seed/admin bootstrap, API routes, and deployment configuration.
- [ ] Ensure CI performs dependency install, lint, typecheck, and production build for each independent repository.
- [ ] Review tracked files to ensure no secrets, local databases, generated assets, or real customer/payment data are included.
- [ ] After implementation is complete, create or use the two authorized GitHub repositories and push each independent Git history; obtain owner/repository destinations if they are not available from the connected GitHub account.

## Self-review

- Spec coverage: customer storefront, account, Google/password auth, cart, checkout, COD/PayOS, payment integrity, promotions, inventory, admin operations, Cloudinary, Resend, local database, deploy readiness, and GitHub publication each have an owning task.
- Step scan: each task creates one independently reviewable layer and lists its concrete paths and interfaces; no implementation work is started before approval of this plan.
- Type consistency: backend services own pricing and commerce state; frontend consumes typed API contracts and does not write domain state directly.
- Review focus: all five high-risk conditions are assigned to the feature tasks that own them.
- Proportion: nine tasks group work by cohesive vertical capability while preserving the frontend/backend boundary.
- Automated tests are not added or run in this plan; validation uses lint, typecheck, build, and configuration review.
