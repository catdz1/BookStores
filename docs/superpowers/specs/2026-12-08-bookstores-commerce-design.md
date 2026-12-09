# BookStores Commerce Design

## Intent

Build BookStores as a Vietnamese online bookstore intended to grow into a real commercial product. Customers should be able to discover books, pay and track orders; staff should be able to manage catalog, stock, and fulfillment. The user selected separate frontend and backend repositories and wants both pushed to GitHub after implementation is complete.

## Goals

- Provide a responsive customer storefront with book discovery, search, categories, book details, cart, checkout, account, and order history.
- Support email/password and Google sign-in with JWT sessions stored in HttpOnly cookies.
- Support COD and PayOS checkout, with a clear payment integration boundary so credentials and provider setup can be added through configuration.
- Provide an admin area for books, categories, inventory, orders, promotions, and staff roles.
- Use PostgreSQL and Prisma for durable catalog, user, inventory, and order data.
- Include production-minded validation, authorization, rate limits, secure defaults, and setup/deployment documentation.
- Keep the frontend and backend independently installable, runnable, and deployable.

## Non-goals for the initial delivery

- Native mobile applications, marketplace sellers, subscriptions, loyalty points, warehouse/ERP integrations, and multi-country storefronts.
- Live shipping-carrier label purchase or automatic carrier-rate lookup. Checkout will use configurable shipping fees and admin-managed fulfillment statuses.
- Production credentials or external account provisioning. Integrations must work in local development with documented configuration and graceful missing-credential behavior.

## Anti-goals

- Do not store payment-card data or trust client-submitted prices, roles, stock, or order totals.
- Do not mark an online payment paid based only on a browser redirect; payment state must be confirmed by a verified provider callback/webhook.
- Do not expose administrative actions through UI-only checks; enforce permissions in the API.

## Constraints and calls

- The user's stack is fixed: React, TypeScript, Vite, Tailwind CSS, Shadcn/UI, Lucide React, React Router DOM, TanStack Query, Zustand, Axios, React Hook Form, Zod; Node.js, Express, TypeScript with `tsx`, Helmet, CORS, Express Rate Limit, JWT cookies, bcryptjs, Google OAuth client libraries, PostgreSQL, Prisma, Multer, Cloudinary, PayOS/VietQR, COD, and Resend.
- The user chose separate frontend and backend repositories. Repository names are proposed as `BookStores-frontend` and `BookStores-backend`; final GitHub owners/remotes remain to be supplied or discovered at publishing time.
- Locale and currency default to Vietnamese (`vi-VN`) and VND. Secrets and provider keys are environment-only and never committed.
- Product scope is delivered in vertical slices, but the target is the complete customer and admin lifecycle described here.
- Builder calls: use a modular Express API, a single customer/admin web app with role-gated admin routes, and an API version prefix. Use configurable shipping fee rules and a simple promotion model for the first release.

## Approaches considered

1. **Separate frontend and backend repositories with a modular API (selected).** Each app has its own dependencies, configuration, and deployment path. This matches the user's explicit preference and keeps the API boundary clear; it requires coordinating API contracts and two GitHub repositories.
2. **One monorepo with independently deployable apps.** Shared changes and local setup are simpler, but this does not meet the user's request to separate frontend and backend from the beginning.
3. **Hosted commerce backend with a custom React storefront.** This can reduce operational work, but conflicts with the requested Express, Prisma, PostgreSQL, and authentication stack.

## Product behavior

### Customer storefront

- Browse featured, new, and popular books; browse categories; search and filter by title, author, category, and price; sort and paginate results.
- View book cover, title, author, ISBN, description, price, stock/availability, and related books.
- Add/update/remove cart items. Guests keep a local cart; signed-in customers may sync it with the server.
- Checkout collects recipient/contact/address, validates stock and server-calculated totals, applies eligible promotions, calculates configured shipping, and creates COD or PayOS orders.
- Customers can view order details and fulfillment/payment status, and cancel only while the order is in an allowed pre-fulfillment state.
- Account flows include registration, login/logout, Google login, profile/address management, and order history. Password reset is in scope using Resend email links with expiring single-use tokens.

### Admin and operations

- Admins can create/edit/archive books and categories, upload covers to Cloudinary, adjust stock, and manage pricing and featured status.
- Admins can search orders, update fulfillment status through allowed transitions, record COD collection, and view payment state and provider references.
- Admins can create and schedule simple discount-code promotions with date, usage, and minimum-order constraints.
- Admin access is protected by `requireAdmin` in the API; initial admin bootstrap is via a documented seed/configured account, never public self-registration.

### Commerce integrity

- The API is authoritative for product price, discount eligibility, shipping, inventory, and order totals.
- Checkout atomically validates and reserves/deducts stock with the order write; expired/failed PayOS payments release stock. State transitions and webhook processing are idempotent.
- Orders preserve item name/SKU/price snapshots so later catalog edits do not rewrite history.
- COD orders start unpaid; PayOS orders become paid only after a verified callback confirms the transaction.

## Architecture

- `BookStores-frontend`: Vite React TypeScript app. Route groups for public storefront, authentication/account, checkout/orders, and protected admin. TanStack Query owns server state, Zustand owns ephemeral UI/cart state, Axios uses credentialed requests, and shared Zod schemas validate forms and API payloads where practical.
- `BookStores-backend`: Express TypeScript API organized by feature modules (`auth`, `catalog`, `cart`, `checkout/orders`, `payments`, `promotions`, `uploads`, `admin`). Zod validates environment/configuration and request bodies. Middleware covers security headers, CORS, rate limits, cookie parsing, authentication, and admin authorization.
- PostgreSQL is the system of record, modeled in Prisma. Use migrations and a deterministic seed for local demo catalog and an initial admin configured securely.
- Auth uses short-lived signed access tokens in HttpOnly, Secure-in-production, SameSite cookies; password hashes use bcryptjs. Google ID tokens are verified server-side. CORS allows only configured frontend origins with credentials.
- PayOS is the online payment provider for the initial implementation, with COD as an alternative. A verified webhook endpoint updates payment/order state. VietQR may be used through PayOS; direct bank reconciliation is out of scope.
- Multer accepts constrained image uploads; Cloudinary stores images. Resend delivers verification/password-reset and order emails. Failures are logged and surfaced without corrupting order/payment state.
- The API is versioned under `/api/v1`, returns a consistent JSON error shape, and exposes health/readiness endpoints.
- Each repository has its own `.env.example`, README, and local run instructions. Backend provides Docker Compose for PostgreSQL; GitHub Actions can run install, typecheck, build, and lint checks. Include deployment instructions and production-ready configuration examples, but do not deploy to a live production environment as part of this delivery.

## Delivery and acceptance

The completed project should let a developer run both apps locally, migrate/seed the database, browse seeded books, register/sign in, place a COD order, and complete the PayOS flow when valid credentials are configured. An admin can manage catalog/stock and fulfill orders. Both codebases include `.env.example`, run/deploy instructions, and are pushed to their respective GitHub repositories after implementation. The delivery is ready for deployment, but no live production deployment is performed. No secrets or real customer/payment data are included in the repositories.

## Open details for the builder

The builder may select exact package versions, folder/module names, field lengths, validation limits, order/payment enum names, and a sensible responsive visual style while honoring the constraints above. Real provider credentials, deployment target, GitHub organization/account, shipping fee values, and branding assets must come from the user or be represented as documented configuration.
