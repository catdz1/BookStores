# BookStores Admin Implementation Plan

> **For agentic workers:** Use this plan task-by-task with the inline implementation workflow.

**Goal:** Create a standalone admin SPA on port 5174, connected to existing cookie auth and admin APIs, with a literary editorial shell and working placeholder routes.

**Architecture:** A separate React/Vite project owns its API client, auth/session context, route guard, and layout. It consumes existing backend endpoints without sharing runtime state with the storefront.

**Tech Stack:** React, TypeScript, Vite, React Router DOM, TanStack Query, Axios, Tailwind CSS, Lucide React, Zod, React Hook Form.

**Spec:** `docs/superpowers/specs/2026-12-09-bookstores-admin-design.md`

## Global Constraints

- Admin app path: `C:\Users\Lenovo\Projects\BookStores\BookStores-admin`.
- Vite fixed port `5174`; API base defaults to `http://localhost:4000/api/v1`.
- Send HttpOnly cookies with all API calls.
- Admin login has only email and password; reject all non-ADMIN users and call logout.
- Maintain the warm paper / amber palette and requested font pair.
- Do not implement detailed admin CRUD workflows or production deployment.

## Review Focus

- A stale session returns an unauthorized response; invalidate the session and route to login.
- A customer account authenticates but must be logged out before displaying a permission error.
- Admin API requests retain `withCredentials` and use `/users/me` for session restoration.
- Sidebar order badge reports the API's real `pendingOrderCount`, not a local constant.
- Direct navigation to all requested nested routes renders without 404.

### Task 1: Scaffold project and API contract

**Files:** create `BookStores-admin` Vite React TS project; API client, typed auth/dashboard API, environment example, style tokens.

- Add dependencies consistent with existing frontend.
- Configure Vite `server.port=5174` and `strictPort=true`.
- Use a Zod login schema and typed backend envelopes.
- Verify dependency install and typecheck.

### Task 2: Authentication and guarded routing

**Files:** create auth provider, login page, `AdminGuard`, app routes.

- Restore session with `GET /users/me`.
- Login with `{ email, password }`, then check `user.role`.
- Logout non-admin accounts and show the exact requested error.
- Unauthenticated routes redirect to `/login`.

### Task 3: Admin shell and route placeholders

**Files:** create `AdminLayout`, sidebar, page-shell component and placeholder screens.

- Fixed 256px sidebar with seven links, current admin identity, logout.
- Query real dashboard pending order count for the orders badge.
- Add `/books/new`, `/books/:id/edit`, `/orders/:id` and all top-level routes.

### Task 4: Separate storefront navigation

**Files:** modify storefront `src/components/layout/site-header.tsx`.

- Remove the old `/admin` link and unused icon import only.

### Task 5: Verification

- Run `npm install`, `npm run typecheck`, and `npm run build` in the admin project.
- Inspect changed files and ensure no storefront functionality outside the admin link changed.
