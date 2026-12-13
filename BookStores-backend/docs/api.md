# API overview

Base path: `/api/v1`. Response thành công dùng `{ "success": true, "data": ... }`; lỗi dùng `{ "success": false, "code": ..., "message": ... }`. Request body có kiểm tra Zod. Các route cần đăng nhập đọc cookie phiên `bookstores_session`.

## Public

| Method | Path | Chức năng |
| --- | --- | --- |
| GET | `/health` | Trạng thái API |
| GET | `/catalog` | Tìm kiếm, lọc, sắp xếp, phân trang catalog |
| GET | `/catalog/featured` | Sách nổi bật |
| GET | `/catalog/categories` | Danh mục đang hoạt động |
| GET | `/catalog/:slug` | Chi tiết và sách liên quan |
| POST | `/auth/register` | Tạo tài khoản |
| POST | `/auth/login` | Đăng nhập và cấp cookie |
| POST | `/auth/google` | Đăng nhập Google qua credential được server xác minh |
| POST | `/auth/logout` | Thu hồi cookie phiên |
| POST/PUT | `/auth/password-reset` | Gửi yêu cầu / tiêu thụ token đặt lại mật khẩu |
| POST | `/promotions/validate` | Kiểm tra mã ưu đãi theo tổng hàng |
| GET | `/payments/vnpay/return` | Xác minh chữ ký kết quả trả về từ VNPay |
| GET | `/payments/vnpay/ipn` | IPN server-to-server của VNPay; xác minh chữ ký và số tiền |

## Customer (cookie session)

| Method | Path | Chức năng |
| --- | --- | --- |
| GET/PATCH | `/users/me` | Đọc/cập nhật hồ sơ |
| POST/PATCH/DELETE | `/users/addresses[/:id]` | Quản lý địa chỉ |
| GET/POST | `/cart` | Đọc giỏ / hợp nhất giỏ khách |
| PUT/DELETE | `/cart/items/:bookId` | Cập nhật / bỏ mặt hàng |
| POST | `/orders/quote` | Báo giá từ giỏ và mã ưu đãi hiện tại |
| POST/GET | `/orders` | Đặt hàng / lịch sử của tài khoản |
| GET | `/orders/:id` | Chi tiết đơn của chính chủ |
| POST | `/orders/:id/cancel` | Hủy theo quy tắc trạng thái |

## Admin (cookie session + role ADMIN)

| Method | Path | Chức năng |
| --- | --- | --- |
| GET | `/catalog/admin` | Tìm sách, gồm bản lưu trữ |
| POST/PATCH/DELETE | `/catalog[/:id]` | Tạo, sửa, lưu trữ sách |
| PATCH | `/catalog/:id/stock` | Điều chỉnh tồn kho |
| POST/PATCH | `/catalog/admin/categories[/:id]` | Tạo/cập nhật danh mục |
| GET/POST/PATCH/DELETE | `/promotions[/:id]` | Xem, tạo, sửa, tắt mã ưu đãi |
| POST | `/uploads/book-cover` | Tải ảnh bìa lên Cloudinary |
| GET/PATCH | `/orders/admin/orders[/:id/status]` | Tìm đơn / chuyển trạng thái hợp lệ |
| POST | `/orders/admin/orders/:id/cod-collected` | Ghi nhận thu COD |
| GET/PATCH | `/users/admin[/:id]` | Tìm tài khoản / cập nhật role và trạng thái |

## Tích hợp

Endpoint/field chi tiết được định nghĩa trong `src/modules/*/*.schemas.ts`, controller và service. Kết quả VNPay chỉ được ghi nhận sau khi Backend xác minh HMAC-SHA512, mã đơn và số tiền; return URL và IPN đều xử lý lặp an toàn. Các endpoint thay đổi dữ liệu yêu cầu `Origin` khớp cấu hình origin để bảo vệ cookie session giữa origin.
