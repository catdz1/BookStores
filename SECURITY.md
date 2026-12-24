# Tổng quan bảo mật BookStores

Tài liệu này tóm tắt các lớp bảo mật đang được triển khai trong **BookStores**, quy trình báo lỗi bảo mật và các điểm có thể siết chặt thêm trong tương lai.

## Các lớp bảo mật đã triển khai

* **Xác thực & Lưu trữ mật khẩu**
  * Mật khẩu được băm bằng `bcryptjs` (cost factor 12), giới hạn độ dài an toàn `<= 72` byte UTF-8.
  * Refresh token, token xác minh email và token đặt lại mật khẩu chỉ lưu bản băm **SHA-256**.
  * Đăng nhập Google xác minh ID token ở phía server (`google-auth-library`) và chặn tài khoản `ADMIN` đăng nhập/liên kết Google.
* **Bảo mật phiên & Cookie**
  * JWT lưu trong cookie `HttpOnly`, `SameSite=Lax` (bật `secure` trên môi trường production).
  * Tách riêng cặp cookie cho Storefront (`store_*`) và Admin (`admin_*`).
  * Thu hồi phiên tức thì thông qua `AuthSession.revokedAt` và `User.tokenVersion`.
* **Bảo vệ HTTP, CORS & CSRF**
  * Quản lý HTTP security header bằng `helmet`; tắt `x-powered-by`; giới hạn dung lượng JSON body ở `1 MB`.
  * Allowlist `CORS_ORIGINS` chặt chẽ và kiểm tra header `Origin` (`verifyRequestOrigin`) trên mọi request thay đổi dữ liệu (trừ webhook VNPay IPN).
  * Giới hạn tần suất request (rate limit): API chung (`180/phút`), xác thực (`10/15 phút`), checkout (`15/10 phút`), và callback VNPay (`120/phút`).
* **Toàn vẹn thanh toán & dữ liệu**
  * Xác minh chữ ký VNPay IPN bằng `HMAC-SHA512` và `crypto.timingSafeEqual`.
  * Tổng tiền đơn hàng luôn được tính và kiểm chứng lại ở server từ dữ liệu gốc trong database.
  * Toàn bộ truy vấn dùng Prisma parameterized query; không nối chuỗi SQL thô.
* **An toàn Container & Upload**
  * Tải ảnh bìa (`multer`) giới hạn `5 MB`, tối đa `1` file, chỉ chấp nhận MIME type JPEG/PNG/WebP/AVIF.
  * Docker image của backend chạy bằng user `node` (không dùng quyền `root`).

## Các điểm có thể cải thiện thêm

* Đồng nhất độ dài mật khẩu tối thiểu của `changePasswordSchema` (`8` ký tự) với đăng ký/đặt lại mật khẩu (`12` ký tự).
* Bổ sung xoay vòng (rotate) refresh token mỗi lần làm mới phiên.
* Chuyển rate limit từ bộ nhớ RAM sang Redis khi mở rộng ngang nhiều instance backend.
* Kiểm tra thêm *magic bytes* của tệp ảnh upload bên cạnh MIME type từ client.

## Báo lỗi bảo mật

Nếu phát hiện lỗ hổng bảo mật trong repository này, vui lòng không mở public issue kèm chi tiết khai thác. Hãy liên hệ riêng với người quản trị repository qua GitHub.