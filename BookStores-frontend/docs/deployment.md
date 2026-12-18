# Frontend deployment

Hướng dẫn build website tĩnh để đưa lên hosting hỗ trợ static assets. Đây là hướng dẫn chuẩn bị, chưa có production deployment.

## Build

1. Tạo static site dùng Node.js 22 LTS.
2. Đặt biến build `VITE_API_BASE_URL=https://<api-host>/api/v1`.
3. Nếu bật Google login, đặt `VITE_GOOGLE_CLIENT_ID` bằng OAuth Client ID đã cấu hình ở backend.
4. Chạy `npm ci` và `npm run build`; publish thư mục `dist/`.
5. Cấu hình fallback/rewrite mọi route ứng dụng về `index.html` để deep link như `/books/...`, `/account/orders/...` mở được trực tiếp.
6. Chỉ phục vụ HTTPS và cấu hình cache cho asset có hash. Không cache HTML phiên bản cũ quá lâu sau release.

## Kết nối backend

- Thêm origin frontend đã deploy vào `FRONTEND_URL` backend (origin gồm scheme/host, không kèm path).
- Axios gửi cookie credentials; CORS backend phải bật credentials cho đúng origin, không dùng wildcard.
- Production cần HTTPS ở cả hai phía. Đặt cookie `SameSite=Lax` khi cùng site; chỉ dùng `SameSite=None` khi khác site và phải bật `Secure`.
- Google OAuth: khai báo frontend origin trong Google Cloud Console và dùng chung Client ID giữa frontend/backend.
- Thanh toán VNPay redirect về frontend; trạng thái đơn chỉ được cập nhật sau khi Backend xác minh chữ ký HMAC-SHA512 từ kết quả trả về/IPN.

## Release checklist

- Xác nhận API health check, origin CORS, cookie Secure/SameSite và route fallback.
- Đảm bảo mọi biến `VITE_` đều có thể công khai; secret provider chỉ nằm trong backend secret manager.
- Kiểm tra các deep link và cache headers trên staging trước khi phát hành.
