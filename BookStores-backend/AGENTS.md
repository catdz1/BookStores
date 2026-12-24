# BookStores Backend — Hướng dẫn cho Codex / AI Agent

## Các ràng buộc kiến trúc cần giữ

* **Xác thực & Phiên đăng nhập:** Dùng cơ chế xác thực lai (JWT trong cookie `HttpOnly` + tra cứu bảng `AuthSession` trên PostgreSQL). Giữ tách biệt cặp cookie giữa Storefront (`store_*`) và Admin (`admin_*`), cùng kiểm tra `tokenVersion` trong `src/middleware/verify-token.ts`.
* **Database & Migration:**
  * **Không bao giờ** chỉnh sửa hay viết lại các file cũ trong `prisma/migrations/`. Mọi thay đổi schema phải tạo migration mới.
  * Giữ cơ chế xóa mềm cho sách trong danh mục (`active = false`, `status = 'HIDDEN'`) và ràng buộc `onDelete: Restrict` ở quan hệ `Order -> User`, `Book -> Category`.
  * Giữ bất biến các trường snapshot trong `OrderItem` sau khi tạo đơn.
* **Đồng thời (Concurrency) & Tồn kho:**
  * Giữ transaction mức cô lập `Serializable` cho các luồng checkout, hủy đơn, cập nhật trạng thái đơn và xác nhận thanh toán.
  * Luôn sắp xếp danh sách sản phẩm theo `bookId` trước khi trừ kho bằng `updateMany` có điều kiện (`stock >= quantity`) để tránh deadlock và bán âm kho.
* **Thanh toán & Vận chuyển:**
  * `returnUrl` của VNPay chỉ dùng để đọc hiển thị cho client; **chỉ** webhook IPN đã xác thực (`/api/v1/payments/vnpay/ipn`) mới được phép cập nhật trạng thái thanh toán.
  * Luôn xác minh chữ ký VNPay HMAC-SHA512 bằng `crypto.timingSafeEqual` và đối chiếu lại số tiền với database.
  * Giữ cơ chế `Idempotency-Key` ở `POST /api/v1/orders` (trả `201` khi tạo mới, `200` khi gửi lại cùng key).

## Kiểm tra trước khi hoàn tất

Trước khi kết thúc thay đổi ở backend, chạy đủ 3 lệnh:

1. `npm run typecheck`
2. `npm run test`
3. `npm run build`