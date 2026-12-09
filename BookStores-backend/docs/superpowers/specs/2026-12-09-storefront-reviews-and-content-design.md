# Storefront Reviews and Content Design

## Intent

Improve BookStores' storefront with clear public navigation, useful editorial content, visible customer feedback, an order-backed best-seller list, and a working contact form. Reviews and contact submissions are stored in PostgreSQL so the local project behaves like a real shop.

## Goals

- Replace the old header links with Trang chủ, Tất cả sách, Giới thiệu, Góc biên tập, and Liên hệ on desktop and mobile.
- Add About, Contact, Editorial listing, and Editorial detail routes.
- Let any signed-in user create or update one 1–5 star review per book; let admins remove a review.
- Show average rating and review count on book cards and details, plus reviewer comments and a review form on detail pages.
- Show eight best sellers on the home page, ordered by quantity in non-cancelled, confirmed orders; fill any gaps using rating, featured status, then recency.
- Store contact form submissions and show a success state after the API accepts the message.
- Seed a small, repeatable set of sample customer reviews for the seeded books.

## Non-goals

- Purchase verification before reviewing.
- Editorial CMS, dynamic news ingestion, email delivery, or production deployment.
- Allowing users to delete reviews; authors can edit, and admins can delete.

## Constraints

- Keep the separate React/Vite frontend and Express/Prisma backend.
- Use the existing PostgreSQL database, React Router, TanStack Query, Zod, Tailwind, and Lucide.
- Preserve existing cart, account, and admin routes.
- Do not read, print, or change `.env` secrets.
- Apply additive Prisma migrations; do not reset or clear existing local data.
- Review eligibility is login-only, with one review per user per book.
- Best-seller sales counts include PLACED, PROCESSING, SHIPPED, and DELIVERED orders; exclude PENDING_PAYMENT and CANCELLED.
- If fewer than eight books have sales, append distinct active books by average rating, featured status, and newest update. Never invent sales counts.
- Contact messages are persisted in the database. The public form confirms only after the API reports success.

## Approaches considered

1. Static sample ratings and fixed best-seller picks: fastest, but gives misleading data once the shop is used.
2. Real persisted reviews and order-derived best sellers with a catalog fallback: chosen because it stays useful for a new local store while preserving honest sales counts.
3. Verified-purchase-only reviews and best sellers from delivered orders only: stronger commerce controls, but the user chose login-only reviews and asked to count valid non-cancelled orders.

## Design

- Add `Review` with a unique `(bookId, userId)` key, rating/comment, timestamps, and cascading Book/User relations. Public catalog results include `averageRating` and `reviewCount`; detail also includes recent reviews and the signed-in user's review when authenticated.
- Add review API routes for public listing, authenticated upsert/edit, and admin list/delete. Validate rating and comment with Zod and enforce ownership in the service layer.
- Add `ContactMessage` and a public validated submission endpoint; the local app stores each message and returns a success response. Admins can review submissions in an inbox route.
- Compute sold counts using grouped `OrderItem.quantity`; select active sold books first and fill to eight from review average, featured status, and recency, without duplicates.
- Add a reusable star summary to product cards and book details. Detail page also lists customer comments and lets signed-in users edit their own review.
- Add accessible responsive navigation, static About and Contact pages, and four evergreen editorial articles with individual detail routes.
- Extend the admin area with review moderation and contact inbox pages.
- Seed sample reviews with deterministic demo-only customer accounts that have no login credentials.

## Acceptance

- Routes and navbar labels match the requested paths and old navbar links are removed.
- API rejects unauthenticated review writes, invalid ratings/comments, and cross-user edits; an admin can delete any review.
- Average/count values match stored reviews and appear in cards and detail.
- Best sellers use actual eligible order quantities, then distinct fallback books to reach eight when available.
- Contact submissions validate, persist, and return success; admin can view them.
- Editorial listing opens all four article detail pages.
- Prisma migration applies without dropping existing data; seed remains repeatable.
- Backend tests, lint, typecheck, build, and frontend lint, typecheck, build pass.
