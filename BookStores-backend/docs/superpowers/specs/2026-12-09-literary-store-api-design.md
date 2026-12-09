# Hiệu Sách Văn Chương: Data and API Design

## Goal

Replace the current demonstration catalog with a coherent literary bookstore dataset and provide persistent APIs for book discovery, wishlists, newsletter registration, and editorial content.

## Decisions

- Keep the current Express, TypeScript, Prisma, PostgreSQL, Zod, and routing conventions.
- Keep `/api/v1/catalog` working and add `/api/v1/books` as the requested catalog alias.
- Add `language` and `format` to books with Vietnamese paperback defaults.
- Store editorial posts in PostgreSQL. Store their book references as `featuredBookSlugs String[]`; resolve these slugs to active catalog books in list and detail responses.
- Wishlist routes require the existing JWT middleware. Newsletter registration is public and idempotent.
- The seed owns four requested categories and 32 books, 16 sample reviews, seven editorial posts, and optional admin bootstrap from environment variables.
- Reset only the verified `bookstores_dev` database after generating the migration, as explicitly requested.

## API Shape

- `GET /api/v1/books` returns the existing paginated envelope with rating metrics and supports category, search, price, rating, language, format, and requested sort values.
- `GET /api/v1/wishlist` returns wishlist rows with books and rating metrics; `POST /api/v1/wishlist/toggle` returns the changed state and book.
- `POST /api/v1/newsletter/subscribe` returns a successful idempotent response for both new and existing addresses.
- `GET /api/v1/editorial` returns `featured`, `items`, and unique `mentionedBooks`; `GET /api/v1/editorial/:slug` returns a post and its resolved books.

## Validation

- Unit tests cover catalog filtering/sort parsing, newsletter normalization/validation, and editorial response selection/resolution behavior where practical.
- Prisma validation, migration reset/seed against `bookstores_dev`, backend tests, typecheck, lint, and production build must pass.
- Seed invariants: four categories, eight books per category, 16 reviews, seven posts, and one featured post.
