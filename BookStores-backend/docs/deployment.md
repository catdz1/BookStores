# Backend deployment

Tài liệu này mô tả cấu hình cho một dịch vụ Node.js và PostgreSQL managed hoặc self-hosted. Chưa triển khai lên môi trường thực tế.

## Chuẩn bị dịch vụ

1. Tạo PostgreSQL 16+ có backup tự động, TLS và quyền riêng cho ứng dụng.
2. Tạo dịch vụ Node.js dùng Node 22 LTS. Lệnh build: `npm ci && npm run db:generate && npm run build`; lệnh start: `npm start`.
3. Đặt biến môi trường từ `.env.example` trong secret manager của hosting. Không commit giá trị thật.
4. Trỏ `DATABASE_URL` tới database managed. Dùng connection pooler nếu hosting yêu cầu; giữ URL tương thích Prisma.
5. Chạy `npm run db:deploy` trong release step trước khi bật phiên bản ứng dụng mới. Chỉ chạy `npm run db:seed` theo quy trình bootstrap có kiểm soát.
6. Cấu hình health check tại `/api/v1/health`, HTTPS, log tập trung, cảnh báo lỗi và chính sách backup/restore.

## Origin, cookie và CORS

- `FRONTEND_URL` phải là origin đầy đủ của frontend, không có path. CORS chỉ cho phép origin này và credentials.
- Nếu frontend/backend cùng site qua HTTPS, để `COOKIE_SAME_SITE=lax`; khi thực sự khác site, dùng `COOKIE_SAME_SITE=none`, HTTPS bắt buộc và `COOKIE_DOMAIN` phù hợp nếu chia sẻ domain.
- Production cookie tự bật `Secure`. Không dùng cookie `SameSite=None` trên HTTP.
- Các request ghi dữ liệu cần header `Origin` khớp origin đã cấu hình. Không mở CORS wildcard khi dùng cookie.
- Đặt `JWT_ACCESS_SECRET` ngẫu nhiên tối thiểu 32 ký tự; giới hạn quyền truy cập secret và luân chuyển theo quy trình vận hành.

## VNPay, Google, ảnh và email

- Cấu hình `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_URL` và `VNPAY_RETURN_URL` ở Backend. Dùng sandbox URL khi thử nghiệm; đặt return URL tới `https://<storefront-host>/payment/vnpay-return` và cấu hình IPN URL `https://<api-host>/api/v1/payments/vnpay/ipn` trong VNPay.
- Trong Google OAuth, thêm origin frontend làm authorized JavaScript origin và dùng cùng Client ID ở `GOOGLE_CLIENT_ID` backend cùng `VITE_GOOGLE_CLIENT_ID` frontend.
- Cấu hình Cloudinary credential ở backend; chỉ backend nhận API secret.
- Xác minh domain gửi thư và cấu hình `SMTP_USER / SMTP_PASS` cùng `EMAIL_FROM`. Luồng reset password cần email hoạt động.
- Nếu provider credentials không được cấu hình, các route cần provider sẽ báo lỗi có kiểm soát; COD và catalog vẫn dùng được.

## Release checklist

- Thiết lập biến môi trường production và kiểm tra `/api/v1/health`.
- Áp dụng migrations đã commit; xác minh seed/bootstrap admin bằng mật khẩu một lần mạnh và thu hồi bootstrap secret sau đó.
- Kiểm tra URL webhook, frontend origin, HTTPS và chế độ cookie trên staging trước release.
- Theo dõi thanh toán webhook và công việc tự hủy thanh toán chờ quá hạn; cấu hình restart policy cho dịch vụ.
- Thiết lập backup, restore drill, cảnh báo lỗi và quy trình xử lý lộ secret.

### Gmail SMTP

Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER` to the sending Gmail address, and `SMTP_PASS` to a Google App Password (not the regular account password). Gmail requires 2-Step Verification before an App Password can be created. `EMAIL_FROM` is optional; by default the backend uses `BookStores <SMTP_USER>`. Keep these credentials only in the backend environment and never commit them.