# BookStores Admin — Design

## Intent

Create an independent desktop-first admin application for “Hiệu Sách Văn Chương” at `BookStores-admin`, served from `http://localhost:5174` and backed by the existing API at `http://localhost:4000/api/v1`. This separates staff operations from the customer storefront while reusing the existing HttpOnly cookie session.

## Goals

- Provide an admin-only login screen with email/password, password visibility control, and no registration or social login.
- Verify the current session with `/users/me`, reject non-admin accounts and immediately call `/auth/logout`.
- Protect all application routes with `AdminGuard`.
- Establish the shared literary editorial design system and a fixed 256px sidebar with seven navigation destinations, pending-order badge, administrator identity, and logout.
- Provide working route shells for overview, books, book create/edit, orders, order detail, categories, customers, editorial, and settings.
- Remove the old admin destination from the storefront navbar.

## Non-goals

- Implement the detailed CRUD screens for books, orders, categories, customers, editorial, or settings in this step.
- Add a registration flow, social authentication, or a second authentication backend.
- Deploy or publish the admin application.

## Chosen approach

Use a standalone React + TypeScript + Vite SPA, React Router, TanStack Query, Axios, Tailwind CSS, and Lucide React. This follows the existing frontend stack, avoids coupling admin routing and bundles to the storefront, and uses the backend session cookie directly. Login and session checks use the existing auth endpoints; the pending-order badge reads the admin dashboard API. Other sections are clearly labeled route shells until their workflows are specified.

## Design

- Modern Literary / Editorial, optimized for desktop around 1440px.
- Warm paper `#fff8f5`, white cards, `#e0d8d5` borders, 8px card corners, amber `#b45309` with hover `#92400e`.
- Playfair Display for titles and brand; Be Vietnam Pro for interface content and data.
- Fixed `w-64` sidebar, amber active navigation, spacious but data-oriented content canvas.
- Responsive fallback keeps navigation reachable on narrower screens without changing the desktop-first design.

## API contract

- `POST /auth/login` body `{ email, password }`; response user at `data.user`.
- `GET /users/me` response user at `data.user`; protected by the HttpOnly session cookie.
- `POST /auth/logout` clears the session cookie.
- `GET /admin/dashboard?period=7d` returns `pendingOrderCount` and requires an admin session.
- Requests use `withCredentials: true`; base URL defaults to `http://localhost:4000/api/v1`.

## Acceptance

- Vite binds port 5174 with strict port enforcement.
- Non-admin users cannot enter the shell and are logged out with the requested message.
- Unauthenticated or expired sessions redirect to `/login`.
- All listed route shells render and the storefront no longer links to `/admin`.
- Admin `npm install`, typecheck, and build complete successfully.
