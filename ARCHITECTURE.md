# Kiến trúc hệ thống BookStores

## 1. Tổng quan tổ chức mã nguồn & hệ thống

BookStores sử dụng cách tổ chức mã nguồn **multi-app monorepo** (3 ứng dụng độc lập nằm chung một Git repository, dùng chung `.nvmrc` và `.github/workflows/ci.yml`):

```text
BookStores/
├── BookStores-backend/    # REST API Express + TypeScript (Modular Monolith)
├── BookStores-frontend/   # Storefront SPA (React + Vite)
├── BookStores-admin/      # Admin Portal SPA (React + Vite)
├── .github/workflows/     # Pipeline CI thống nhất (PostgreSQL 16 + Node 22)
└── .nvmrc                 # Nguồn chuẩn duy nhất cho phiên bản Node.js (22)
```

* **Kiến trúc hệ thống:** Client–Server tách rời. Cả hai ứng dụng SPA giao tiếp với backend thông qua RESTful JSON API có đánh phiên bản (`/api/v1`).
* **Kiến trúc Backend:** Modular Monolith, chia module rõ theo từng miền nghiệp vụ (`auth`, `catalog`, `cart`, `orders`, `payments`, `promotions`, `reviews`, `wishlist`, `editorial`, `admin-portal`, `shipping`, `uploads`).

## 2. Thiết kế API (RESTful mức 2)

* Đánh phiên bản dưới tiền tố `/api/v1` với cấu trúc phản hồi thống nhất:
  * Thành công: `{ "success": true, "data": ... }`
  * Lỗi: `{ "success": false, "code": "...", "message": "...", "issues"?: [...] }`
* Kiểm tra toàn bộ đầu vào bằng schema **Zod** trước khi đi vào logic nghiệp vụ.
* Dùng mã trạng thái HTTP đúng nghĩa (`201` tạo mới, `200` phát lại idempotent, `400` lỗi validate, `401` chưa đăng nhập, `403` sai quyền / sai `Origin`, `404` không tìm thấy, `409` xung đột dữ liệu, `429` vượt rate limit, `503` dịch vụ DB gặp sự cố).

## 3. Mô hình xác thực lai (Hybrid Auth)

Thay vì dùng JWT thuần stateless, BookStores áp dụng mô hình **lai**:

1. Access JWT (15 phút) và refresh JWT (24 giờ) được lưu trong cookie **`HttpOnly`, `SameSite=Lax`** (tự bật `secure` trên môi trường production).
2. Storefront và Admin dùng hai cặp cookie tách biệt (`store_*` và `admin_*`).
3. Mỗi request cần xác thực đều đối chiếu bảng `AuthSession` trong PostgreSQL để kiểm tra `revokedAt`, `expiresAt`, `isActive` và `tokenVersion`.

Đánh đổi này giúp hệ thống thu hồi phiên đăng nhập tức thì khi đăng xuất, đổi/đặt lại mật khẩu hoặc khóa tài khoản.

## 4. Thiết kế Database & xử lý đồng thời

* **Database:** PostgreSQL 16 kết nối qua **Prisma 7** (`@prisma/adapter-pg`).
* **Bảo toàn lịch sử giao dịch:** `OrderItem` snapshot lại tên sách, tác giả, ảnh bìa và đơn giá (`Int`, VNĐ) tại thời điểm mua. Xóa sách trong Admin thực hiện xóa mềm (`active = false`, `status = 'HIDDEN'`).
* **Chống bán âm kho & deadlock:**
  * Luồng checkout và chuyển trạng thái đơn chạy trong transaction mức cô lập `Serializable`.
  * Các dòng sản phẩm được sắp xếp theo `bookId` trước khi trừ kho có điều kiện (`stock >= quantity`).
  * Lượt dùng mã giảm giá tăng có điều kiện (`usageCount < usageLimit`).
* **Tính Idempotent:**
  * Tạo đơn hàng áp dụng ràng buộc `@@unique([userId, idempotencyKey])` kèm kiểm tra hash payload.
  * VNPay IPN lưu `PaymentEvent.providerEventId` dạng `@unique` để chống xử lý trùng.

## 5. Tích hợp bên thứ ba

* **Thanh toán:** VNPay (ký request và xác minh IPN bằng HMAC-SHA512).
* **Vận chuyển:** GHN, AhaMove và Lalamove kèm fallback báo giá an toàn và cơ chế khóa thử lại (retry lock) khi tạo vận đơn.
* **Lưu trữ & Email:** Cloudinary (tải ảnh bìa sách) và SMTP/Gmail (xác minh email, thông báo đơn hàng).