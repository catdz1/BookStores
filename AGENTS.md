# BookStores — Hướng dẫn cho Codex / AI Agent

## Tổng quan

* Monorepo đa ứng dụng (multi-app monorepo) gồm 3 ứng dụng độc lập (không có `package.json` ở thư mục gốc):
  * `BookStores-backend/`: Node.js + Express + TypeScript + Prisma 7 + PostgreSQL 16 (kiến trúc Modular Monolith).
  * `BookStores-frontend/`: React + Vite + TypeScript (Storefront SPA cho khách hàng).
  * `BookStores-admin/`: React + Vite + TypeScript (Admin Portal SPA, cổng `5174`).
* Phiên bản Node.js: **22 LTS** (khai báo trong `.nvmrc`; ràng buộc qua `engines.node: ">=22 <23"`).

## Lệnh kiểm tra & build

Chạy lệnh bên trong từng thư mục ứng dụng (không giả định có npm script ở thư mục gốc):

* **Backend (`BookStores-backend/`)**
  * `npm run typecheck` — Kiểm tra TypeScript (`tsc --noEmit -p tsconfig.json`)
  * `npm run test` — Chạy unit test (Node test runner qua `tsx --test`)
  * `npm run build` — Biên dịch sang `dist/`
* **Storefront (`BookStores-frontend/`)**
  * `npm run typecheck` — Kiểm tra TypeScript (`tsc -b --pretty`)
  * `npm run test:copy` — Kiểm tra nội dung tiếng Việt & lỗi mã hóa (mojibake)
  * `npm run build` — Typecheck + build Vite production
* **Admin (`BookStores-admin/`)**
  * `npm run typecheck` — Kiểm tra TypeScript (`tsc --noEmit`)
  * `npm run build` — Typecheck + build Vite production
  * *(Hiện chưa cấu hình script `lint` hoặc `test`.)*

## Quy ước & An toàn

* **Không bao giờ** đọc, in, sửa hoặc commit các file `.env` cá nhân.
* Giữ diff tối giản và đúng phạm vi yêu cầu; không sửa `package-lock.json` trừ khi dependency thực sự thay đổi.
* Khi làm việc với backend (routes, auth, Prisma schema, thanh toán), hãy đọc thêm `BookStores-backend/AGENTS.md` trước khi chỉnh sửa.