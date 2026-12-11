# Hiệu Sách Văn Chương — Admin Portal

Cổng quản trị độc lập dành cho nhân viên vận hành Hiệu Sách Văn Chương. Ứng dụng React/TypeScript gọi REST API của `BookStores-backend` và xác thực phiên quản trị bằng HttpOnly cookie.

## Chức năng

- Dashboard theo dõi doanh thu, đơn hàng đã giao, đơn chờ xử lý và cảnh báo tồn kho.
- Quản lý sách, giá, ảnh, tồn kho và thể loại.
- Tạo, tra cứu và cập nhật tiến trình đơn hàng; lưu ghi chú nội bộ và thông tin vận chuyển.
- Quản lý khách hàng, bài viết Góc biên tập và cài đặt cửa hàng.
- Đặt lịch tự động bật chế độ bảo trì và cấu hình ngưỡng cảnh báo tồn kho.

## Yêu cầu

- Node.js 22 trở lên và npm.
- `BookStores-backend` đang chạy tại `http://localhost:4000`.
- Tài khoản có role `ADMIN` đã được tạo trong PostgreSQL.

## Chạy local

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

Vite chạy cố định tại **http://localhost:5174**. API mặc định là `http://localhost:4000/api/v1`.

### Biến môi trường

| Biến | Giá trị local | Mục đích |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:4000/api/v1` | Địa chỉ REST API của Backend. |
| `VITE_APP_ROLE` | `admin` | Đánh dấu request thuộc Admin Portal. |

Các biến `VITE_` được nhúng công khai vào bundle trình duyệt. Không đặt database URL, JWT secret, PayOS key, Cloudinary secret hoặc Resend key ở đây; các thông tin đó chỉ cấu hình trong Backend.

## Tài khoản quản trị seed

Seed đọc `BOOTSTRAP_ADMIN_EMAIL` và `BOOTSTRAP_ADMIN_PASSWORD` từ `BookStores-backend/.env`. Mẫu mặc định đặt email là `admin@example.com`, còn mật khẩu để trống có chủ đích nên **chưa tạo tài khoản** cho đến khi bạn tự đặt mật khẩu dài ít nhất 12 ký tự trong `.env` backend.

```powershell
cd ..\BookStores-backend
Copy-Item .env.example .env
# Điền DATABASE_URL, JWT_ACCESS_SECRET và BOOTSTRAP_ADMIN_PASSWORD trong .env
npm ci
npm run db:generate
npm run db:migrate
npm run db:seed
```

Không có mật khẩu quản trị dùng chung được lưu trong repository. Đăng nhập bằng email và mật khẩu bootstrap; backend chỉ cấp quyền nếu tài khoản có role `ADMIN`.

## Lệnh dự án

| Lệnh | Mục đích |
| --- | --- |
| `npm run dev` | Chạy máy chủ phát triển Vite trên cổng 5174. |
| `npm run typecheck` | Kiểm tra kiểu TypeScript. |
| `npm run build` | Kiểm tra kiểu và tạo static bundle trong `dist/`. |
| `npm run preview` | Xem trước bản build local. |

## Triển khai

Xem [hướng dẫn triển khai Admin Portal](docs/deployment.md). Repository cung cấp hướng dẫn build; ứng dụng chưa được deploy production.
