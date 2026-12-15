# Hiệu Sách Văn Chương

Monorepo mô phỏng một nền tảng thương mại điện tử bán sách, gồm Storefront cho độc giả, Admin Portal độc lập và REST API. Dự án chạy local hoặc bằng Docker Compose; chưa triển khai production.

| Ứng dụng | Thư mục | Địa chỉ local |
| --- | --- | --- |
| Storefront | `BookStores-frontend` | http://localhost:5173 |
| Admin Portal | `BookStores-admin` | http://localhost:5174 |
| Backend API | `BookStores-backend` | http://localhost:4000/api/v1 |

## Công nghệ

- **Storefront/Admin:** React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Zustand, Axios, React Hook Form, Zod và Lucide React.
- **Backend:** Node.js, Express, TypeScript, PostgreSQL và Prisma ORM.
- **Tích hợp:** JWT Access/Refresh Token trong HttpOnly cookie tách riêng cho Storefront/Admin, Google OAuth, VNPay Sandbox, Cloudinary và Gmail SMTP qua Nodemailer.

## Tính năng chính

### Storefront

- Trang chủ, catalog, tìm kiếm, lọc theo thể loại/giá/đánh giá/ngôn ngữ/định dạng, chi tiết sách, đánh giá và Góc biên tập.
- Giỏ hàng, yêu thích, tài khoản, lịch sử đơn hàng, địa chỉ giao hàng và đổi mật khẩu.
- Checkout yêu cầu chọn phương thức thanh toán: COD hoặc VNPay; VNPay hỗ trợ return/IPN có xác minh chữ ký, tự động hủy giao dịch thất bại và xử lý lặp an toàn.
- Kiến trúc Shipping Adapter kết nối GHN, Lalamove và AhaMove Sandbox: GHN giao tiêu chuẩn toàn quốc; Lalamove và AhaMove giao hỏa tốc nội thành Hà Nội. Checkout trả báo giá theo địa chỉ, tạo vận đơn sau khi đơn COD được tạo hoặc VNPay thanh toán thành công, lưu liên kết theo dõi và hỗ trợ hủy/đồng bộ trạng thái theo hãng. Khi nhà cung cấp hỏa tốc chưa cấu hình hoặc tạm thời không khả dụng, hiển thị cước ước tính dự phòng.
- Cài đặt công khai đồng bộ phí giao hàng, phương thức thanh toán, liên hệ hiệu sách và chế độ/lịch bảo trì.

### Admin Portal

- Dashboard với biểu đồ kết hợp doanh thu và số đơn theo tuần này, tháng này, năm nay; chỉ đơn `DELIVERED` được tính vào doanh thu và tổng đơn hoàn thành.
- Quản lý sách, tồn kho, thể loại, đơn hàng, khách hàng, bài biên tập và cài đặt cửa hàng.
- Danh sách/chi tiết đơn tự làm mới định kỳ; Admin nhận cảnh báo khi giao dịch VNPay dẫn tới đơn tự hủy. Hủy đơn hợp lệ hoàn tồn kho và lượt dùng mã giảm giá trong transaction.
- Cấu hình ngưỡng tồn kho, phí giao hàng, phương thức thanh toán và lịch bảo trì; có thể kiểm tra email SMTP ngay từ trang Cài đặt.

### Email và bảo mật

- Gmail SMTP gửi thư HTML xác nhận đơn COD, xác nhận sau khi VNPay thanh toán thành công, cập nhật khi đơn bắt đầu giao và đặt lại mật khẩu.
- Nếu thiếu `SMTP_USER` hoặc `SMTP_PASS`, service dùng fallback ghi log để không chặn luồng giao dịch local/CI. Muốn nhận email thật, cần cấu hình App Password Google.
- Cookie HttpOnly, Access Token/Refresh Token và phiên Storefront/Admin tách biệt; API Admin yêu cầu role `ADMIN`.
- API giới hạn tần suất theo IP cho đăng nhập/đăng ký/đặt lại mật khẩu, tạo đơn và email thử nghiệm Admin; cấu hình `RATE_LIMIT_TESTS=true` chỉ dành cho kiểm thử rate limiter.
- Đơn VNPay chưa thanh toán sẽ hết hạn sau 15 phút; bộ quét chạy mỗi 5 phút, hủy đơn quá hạn một cách idempotent và hoàn lại tồn kho/voucher.
- Tồn kho được giữ trong transaction khi tạo đơn để tránh bán vượt kho; hủy đơn hoàn kho an toàn và idempotent.

## Cấu trúc

```text
BookStores/
├── .github/workflows/ci.yml
├── docker-compose.yml
├── BookStores-backend/
├── BookStores-frontend/
└── BookStores-admin/
```

Mỗi ứng dụng có `package.json`, lockfile và `.env.example`. Không commit `.env` hoặc thông tin xác thực.

## Cấu hình môi trường

Các giá trị dưới đây là placeholder. Tạo `.env` từ `.env.example` tương ứng và chỉ điền secret trong máy local hoặc secret manager; không commit file `.env`.

### Backend (`BookStores-backend/.env`)

```dotenv
NODE_ENV=development
PORT=4000
DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<database>?schema=public
FRONTEND_URL=http://localhost:5173
STOREFRONT_ORIGIN=http://localhost:5173
ADMIN_ORIGIN=http://localhost:5174
CORS_ORIGINS=http://localhost:5173,http://localhost:5174
COOKIE_SECURE=false
JWT_ACCESS_SECRET=<random-secret-at-least-32-characters>
JWT_REFRESH_SECRET=<different-random-secret-at-least-32-characters>
BOOTSTRAP_ADMIN_EMAIL=your-admin@example.com
BOOTSTRAP_ADMIN_PASSWORD=<your-local-admin-password>
GOOGLE_CLIENT_ID=<your-google-oauth-client-id>
VNPAY_TMN_CODE=<your-vnpay-sandbox-terminal-code>
VNPAY_HASH_SECRET=<your-vnpay-sandbox-hmac-secret>
VNPAY_URL=https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html
VNPAY_RETURN_URL=http://localhost:5173/payment/vnpay-return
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
SHIPPING_FEE_VND=30000
FREE_SHIPPING_THRESHOLD_VND=500000
```

GHN phục vụ toàn quốc; Lalamove và AhaMove chỉ được cung cấp khi địa chỉ nhận ở Hà Nội. GHN cần `GHN_API_TOKEN` và `GHN_SHOP_ID` để tra địa giới, lấy cước/ngày giao và tạo vận đơn. Lalamove dùng `LALAMOVE_API_KEY`/`LALAMOVE_API_SECRET`; AhaMove dùng `AHAMOVE_API_KEY`/`AHAMOVE_SHOP_MOBILE`. Nếu thiếu thông tin hãng hỏa tốc, báo giá dùng ước tính an toàn và mã dự phòng được đánh dấu rõ trong Admin, không thể đồng bộ mã đó với Sandbox.

Để bật Gmail SMTP, bật **2-Step Verification** cho tài khoản Google rồi tạo **App Password 16 ký tự**. Dùng App Password ở `SMTP_PASS`, không dùng mật khẩu đăng nhập Google. Nếu để trống `SMTP_USER` hoặc `SMTP_PASS`, email chuyển sang fallback ghi log và không chặn luồng đặt đơn; email thực tế sẽ không được gửi. `EMAIL_FROM` có thể bỏ trống để Backend tự ghép `BookStores <SMTP_USER>`.

Google OAuth, VNPay, Cloudinary và SMTP có thể để trống nếu không dùng tích hợp tương ứng. Không bao giờ đưa credential vào biến `VITE_`.

### Storefront và Admin

`BookStores-frontend/.env`:

```dotenv
VITE_API_BASE_URL=http://localhost:4000/api/v1
VITE_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>
```

`BookStores-admin/.env`:

```dotenv
VITE_API_BASE_URL=http://localhost:4000/api/v1
VITE_APP_ROLE=admin
```

Các biến `VITE_` được đóng gói công khai trong trình duyệt; chỉ dùng cho cấu hình không bí mật.

## Chạy nhanh bằng Docker

Cài Docker Desktop, mở Docker Engine và chạy từ thư mục gốc:

```powershell
docker compose up --build -d
```

| Dịch vụ | Địa chỉ |
| --- | --- |
| Storefront | http://localhost:5173 |
| Admin Portal | http://localhost:5174 |
| Backend health | http://localhost:4000/api/v1/health |

Compose khởi chạy PostgreSQL, chạy migration/seed Backend và phục vụ hai SPA qua Nginx. Có thể đặt các biến muốn ghi đè trong `.env` gốc (dùng placeholder trong tài liệu, không commit giá trị thật). Tài khoản bootstrap Admin được điều khiển bởi `BOOTSTRAP_ADMIN_EMAIL` và `BOOTSTRAP_ADMIN_PASSWORD` trong cấu hình Compose.

Dừng dịch vụ:

```powershell
docker compose down
```

Lệnh này giữ volume PostgreSQL. Chỉ dùng `docker compose down -v` nếu muốn xóa dữ liệu local.

## Chạy từng dịch vụ local

Yêu cầu Node.js 22+ và PostgreSQL. Tại từng thư mục ứng dụng, cài dependencies bằng `npm ci` (hoặc `npm install` nếu đang thay đổi dependencies). Với Backend, trước hết sao chép `.env.example` thành `.env`, điền `DATABASE_URL` và JWT secret placeholder riêng của bạn, sau đó:

```powershell
cd BookStores-backend
npm ci
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Chạy Storefront và Admin trong các terminal riêng:

```powershell
cd BookStores-frontend
npm ci
npm run dev
```

```powershell
cd BookStores-admin
npm ci
npm run dev
```

Backend scripts bổ sung: `npm run db:deploy` áp dụng migration đã commit; `npm test` chạy unit tests; `npm run typecheck` và `npm run build` kiểm tra kiểu và build. Storefront có `npm run test:copy`, `npm run typecheck` và `npm run build`. Admin có `npm run typecheck` và `npm run build`.

## CI

GitHub Actions tại `.github/workflows/ci.yml` chạy các job Backend, Storefront và Admin khi push hoặc pull request vào `main`. Backend tạo Prisma Client trước khi typecheck/build; các dự án chạy kiểm tra phù hợp với scripts hiện có.

## Triển khai

Tài liệu hướng dẫn nằm trong `BookStores-backend/docs/deployment.md`, `BookStores-frontend/docs/deployment.md` và `BookStores-admin/docs/deployment.md`. Cần cấu hình HTTPS, CORS/origin, cookie, callback VNPay và secret production riêng. Dự án hiện chưa được triển khai lên production.
