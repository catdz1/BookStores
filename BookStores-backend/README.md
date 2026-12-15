# BookStores Backend

REST API cho Hiệu Sách Văn Chương, viết bằng Node.js, Express và TypeScript; dùng PostgreSQL với Prisma ORM và `@prisma/adapter-pg`.

## Chức năng

- Auth cookie HttpOnly, Google OAuth, phân quyền Admin, catalog, giỏ hàng, wishlist, review, newsletter và Góc biên tập.
- Checkout COD/VNPay với Shipping Adapter cho GHN toàn quốc, Lalamove và AhaMove Sandbox tại Hà Nội; báo giá theo địa chỉ, cước dự phòng khi thiếu cấu hình, tạo/hủy vận đơn theo trạng thái thanh toán, lưu liên kết theo dõi và đồng bộ trạng thái qua endpoint Admin chung.
- Transaction giữ tồn kho khi tạo đơn; hủy đơn hợp lệ hoàn tồn kho/lượt mã ưu đãi idempotent. VNPay return/IPN xác minh chữ ký và chốt thành công/thất bại.
- Admin API cho dashboard, sách, đơn hàng, khách hàng, thể loại, bài viết, cấu hình hệ thống và gửi email thử.
- Gmail SMTP qua Nodemailer: email xác nhận COD/VNPay, email trạng thái giao hàng và đặt lại mật khẩu.

## Yêu cầu và chạy local

- Node.js 22+ và npm.
- PostgreSQL local hoặc Docker Desktop.

Tạo `.env` từ `.env.example`, sau đó khởi chạy PostgreSQL và chạy:

```powershell
npm ci
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

API mặc định: `http://localhost:4000/api/v1`; health check: `http://localhost:4000/api/v1/health`.

## Biến môi trường

Các giá trị sau chỉ là ví dụ placeholder; thay bằng giá trị local riêng. Không đọc/commit `.env` chứa secret.

```dotenv
DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<database>?schema=public
JWT_ACCESS_SECRET=<random-secret-at-least-32-characters>
JWT_REFRESH_SECRET=<different-random-secret-at-least-32-characters>
FRONTEND_URL=http://localhost:5173
STOREFRONT_ORIGIN=http://localhost:5173
ADMIN_ORIGIN=http://localhost:5174
GOOGLE_CLIENT_ID=<your-google-oauth-client-id>
VNPAY_TMN_CODE=<your-vnpay-sandbox-terminal-code>
VNPAY_HASH_SECRET=<your-vnpay-sandbox-hmac-secret>
CLOUDINARY_CLOUD_NAME=<your-cloud-name>
CLOUDINARY_API_KEY=<your-cloudinary-api-key>
CLOUDINARY_API_SECRET=<your-cloudinary-api-secret>
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-16-char-app-password
EMAIL_FROM="BookStores <your-email@gmail.com>"
GHN_API_BASE_URL=https://dev-online-gateway.ghn.vn/shiip/public-api
GHN_API_TOKEN=<your-ghn-sandbox-token>
GHN_SHOP_ID=<your-ghn-shop-id>
LALAMOVE_API_BASE_URL=https://rest.sandbox.lalamove.com/v3
LALAMOVE_API_KEY=<your-lalamove-sandbox-key>
LALAMOVE_API_SECRET=<your-lalamove-sandbox-secret>
LALAMOVE_MARKET=VN
AHAMOVE_API_BASE_URL=https://partner-apistg.ahamove.com/v3
AHAMOVE_API_KEY=<your-ahamove-sandbox-key>
AHAMOVE_SHOP_MOBILE=<your-ahamove-sandbox-mobile>
```

GHN Sandbox cấp `GHN_API_TOKEN` và `GHN_SHOP_ID` cho shop thử nghiệm. Lalamove Sandbox cần API key/secret; AhaMove Sandbox cần API key và số điện thoại shop. GHN phục vụ toàn quốc, hai hãng hỏa tốc chỉ dành cho địa chỉ Hà Nội. Nếu thiếu cấu hình hỏa tốc, hệ thống báo cước ước tính dự phòng và không tạo vận đơn thật.

Gmail cần bật **2-Step Verification** và tạo **App Password 16 ký tự** trong cài đặt tài khoản Google; không dùng mật khẩu đăng nhập thường. `EMAIL_FROM` có thể để trống để tự ghép `BookStores <SMTP_USER>`. Nếu thiếu `SMTP_USER` hoặc `SMTP_PASS`, Backend log `[Email Fallback]`; luồng đặt đơn vẫn tiếp tục nhưng email không được gửi. Email thử nghiệm trong Admin sẽ báo lỗi cấu hình nếu chưa có đủ thông tin.

`VNPAY_RETURN_URL` trỏ về `/payment/vnpay-return` của Storefront; cấu hình IPN URL tại VNPay là `https://<api-host>/api/v1/payments/vnpay/ipn`. Kết quả chỉ được chấp nhận sau khi kiểm tra HMAC-SHA512.

## Scripts

| Lệnh | Mục đích |
| --- | --- |
| `npm run dev` | Phát triển với `tsx watch` |
| `npm run db:generate` | Sinh Prisma Client |
| `npm run db:migrate` | Tạo/áp dụng migration trong môi trường phát triển |
| `npm run db:deploy` | Áp dụng migration đã commit |
| `npm run db:seed` | Seed catalog và bootstrap Admin theo cấu hình |
| `npm test` | Chạy unit tests |
| `npm run typecheck` | Kiểm tra TypeScript |
| `npm run build` | Build vào `dist/` |
| `npm start` | Chạy bản build |

Xem [API docs](docs/api.md) và [hướng dẫn triển khai](docs/deployment.md). Production cần HTTPS, CORS allowlist chính xác, JWT secret riêng và secret manager.
