# BookStores API

REST API cho cửa hàng sách trực tuyến BookStores. Backend dùng Node.js, TypeScript, Express, PostgreSQL và Prisma; cung cấp xác thực cookie HttpOnly, catalog, giỏ hàng, đơn hàng COD/VNPay, quản trị, Cloudinary và email Resend.

Prisma Client sử dụng PostgreSQL driver adapter (`@prisma/adapter-pg`) và cấu hình CLI ở `prisma.config.ts`.

## Yêu cầu

- Node.js 24 LTS và npm
- Docker Desktop (hoặc PostgreSQL 16 tương thích)
- Tài khoản nhà cung cấp nếu cần Google OAuth, VNPay, Cloudinary hoặc Resend; các tích hợp này có thể để trống khi phát triển những luồng không dùng chúng.

## Chạy local

```powershell
Copy-Item .env.example .env
docker compose up -d postgres
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

API mặc định chạy tại `http://localhost:4000`; health check: `GET /api/v1/health`. Hãy đặt `JWT_ACCESS_SECRET` trong `.env` thành chuỗi ngẫu nhiên tối thiểu 32 ký tự. Seed tạo catalog mẫu; tài khoản quản trị chỉ được bootstrap khi `BOOTSTRAP_ADMIN_EMAIL` và `BOOTSTRAP_ADMIN_PASSWORD` được cấu hình, mật khẩu tối thiểu 12 ký tự. Không đưa `.env` lên Git.

Để tạo secret cục bộ: `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`.

## Lệnh dự án

| Lệnh | Mục đích |
| --- | --- |
| `npm run dev` | Chạy API với tự tải lại bằng `tsx` |
| `npm run db:generate` | Sinh Prisma Client |
| `npm run db:migrate` | Tạo migration khi phát triển schema |
| `npm run db:deploy` | Áp dụng migration đã commit |
| `npm run db:seed` | Nạp catalog và tùy chọn bootstrap admin |
| `npm run lint` | Kiểm tra quy tắc mã nguồn |
| `npm run typecheck` | Kiểm tra TypeScript |
| `npm run build` | Tạo `dist/` để chạy production |
| `npm start` | Chạy bản build |

## Cấu hình

Sao chép `.env.example` và điền giá trị phù hợp. Các biến bắt buộc và tùy chọn được kiểm tra lúc khởi động trong `src/config/env.ts`. Khi dùng VNPay, khai báo return URL `/payment/vnpay-return` cho Storefront và IPN URL `https://<api-host>/api/v1/payments/vnpay/ipn` trong hệ thống merchant. Backend chỉ ghi nhận kết quả sau khi xác minh chữ ký HMAC-SHA512 và số tiền giao dịch.

Xem [API](docs/api.md) và [hướng dẫn triển khai](docs/deployment.md) để biết endpoint, cấu hình cookie giữa hai origin và checklist đưa dịch vụ lên hosting.

## Bảo mật và dữ liệu

- Giá, giảm giá, phí giao hàng, tồn kho và trạng thái thanh toán được tính/kiểm soát ở backend.
- Không thu thập dữ liệu thẻ. COD và VNPay là hai phương thức thanh toán được hỗ trợ.
- Cookie đăng nhập là HttpOnly; production bật Secure. Khi hai ứng dụng nằm trên các site khác nhau, cấu hình cookie `SameSite=None`, HTTPS và domain phù hợp.
- Các thư mục bí mật, file `.env`, khóa, chứng thư, database local và thư mục build đã được `.gitignore` loại trừ. `.env.example` chỉ chứa tên biến và giá trị mẫu.
