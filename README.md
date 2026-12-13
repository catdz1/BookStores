# Hiệu Sách Văn Chương

Nền tảng thương mại điện tử nhà sách trực tuyến, tổ chức theo monorepo với ba ứng dụng độc lập: cửa hàng dành cho độc giả, cổng quản trị và REST API.

| Ứng dụng | Thư mục | Địa chỉ local |
| --- | --- | --- |
| Storefront | `BookStores-frontend` | http://localhost:5173 |
| Admin Portal | `BookStores-admin` | http://localhost:5174 |
| Backend API | `BookStores-backend` | http://localhost:4000/api/v1 |

## Công nghệ

- **Storefront và Admin:** React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Hook Form, Zod và Lucide React.
- **Backend:** Node.js, Express, TypeScript (`tsx`), PostgreSQL và Prisma ORM.
- **Tích hợp:** JWT Access/Refresh Token trong HttpOnly Cookie, cookie tách biệt theo ứng dụng, Google OAuth, VNPay, Cloudinary và Resend.

## Tính năng

### Cửa hàng — Storefront

- Duyệt, tìm kiếm, lọc và xem chi tiết sách; hiển thị đánh giá, danh mục và bài viết biên tập.
- Danh sách yêu thích, giỏ hàng, báo giá, mã giảm giá, thanh toán COD/VNPay và theo dõi đơn trong tài khoản.
- Đồng bộ phí vận chuyển, phương thức thanh toán và thông tin hiệu sách từ cài đặt công khai.

### Cổng Quản trị — Admin Portal

- Dashboard, quản lý sách/tồn kho, đơn hàng, khách hàng, thể loại, bài viết biên tập và cấu hình cửa hàng.
- Hỗ trợ điều chỉnh trạng thái đơn, ghi chú nội bộ, thông tin giao hàng và ngưỡng cảnh báo tồn kho.
- Doanh thu và tổng đơn hoàn thành chỉ tính đơn `DELIVERED`; đơn `PENDING` được theo dõi riêng để xử lý.
- Đặt lịch tự động bật chế độ bảo trì; quản trị viên vẫn có thể truy cập để tắt bảo trì.

### Bảo mật và đồng bộ

- Access Token ngắn hạn và Refresh Token, lưu bằng HttpOnly Session Cookie; phiên Storefront và Admin được phân tách.
- Middleware xác thực và phân quyền Admin trên API quản trị.
- Giữ tồn kho trong transaction khi tạo đơn để tránh bán vượt số lượng; hoàn kho trong transaction khi hủy đơn hợp lệ.
- Lịch bảo trì được backend kích hoạt khi đến hạn; storefront tự làm mới trạng thái mà không cần tải lại trang.

## Cấu trúc monorepo

```text
BookStores/
├── .github/workflows/ci.yml
├── docker-compose.yml
├── BookStores-admin/
├── BookStores-backend/
├── BookStores-frontend/
└── README.md
```

Mỗi ứng dụng có `package.json`, lockfile và `.env.example` riêng. `.env` cục bộ bị Git bỏ qua; không đưa khóa bí mật hoặc thông tin xác thực vào repository.

## Chạy nhanh toàn bộ hệ thống bằng Docker

Cài Docker Desktop, mở Docker Engine rồi chạy duy nhất lệnh sau tại thư mục gốc `BookStores`:

```powershell
docker compose up --build -d
```

Compose tự khởi chạy PostgreSQL, chạy migration và dữ liệu seed ở Backend, rồi phục vụ hai giao diện bằng Nginx. Lần đầu có thể mất vài phút để tải image và build.
Hãy dừng các dịch vụ local đang chiếm cổng `5432`, `4000`, `5173` hoặc `5174` trước khi chạy Compose.

| Ứng dụng | Địa chỉ |
| --- | --- |
| Cửa hàng Storefront | http://localhost:5173 |
| Cổng Admin | http://localhost:5174 |
| Backend API health check | http://localhost:4000/api/v1/health |

Tài khoản Admin local mặc định: **`admin@example.com`** / **`BookStoresAdmin!2026`**. Đây là thông tin demo dùng riêng cho máy local; hãy đổi trước khi đưa hệ thống ra môi trường công khai. Google OAuth, VNPay, Cloudinary và Resend chưa được cấu hình mặc định; có thể thêm giá trị vào file `.env` ở thư mục gốc trước khi chạy Compose.

```powershell
docker compose down
```

Lệnh trên dừng các container nhưng giữ dữ liệu PostgreSQL trong volume `postgres_data`. Chỉ dùng `docker compose down -v` nếu muốn xóa toàn bộ database local.

Compose đặt `COOKIE_SECURE=false` để HttpOnly cookie hoạt động trên localhost HTTP. Khi triển khai sau HTTPS, đặt `COOKIE_SECURE=true`, thay hai JWT secret và mật khẩu bootstrap bằng giá trị riêng. Các tên biến JWT theo cấu hình Backend là `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET`.

## Chạy local

### Yêu cầu

- Node.js 22 và npm.
- PostgreSQL đang chạy; tạo database, ví dụ `bookstores_dev`.
- PowerShell có thể dùng `npm.cmd` nếu execution policy chặn `npm.ps1`.

### 1. Cấu hình môi trường

Trong từng thư mục dự án, sao chép `.env.example` thành `.env`:

```powershell
Copy-Item BookStores-backend/.env.example BookStores-backend/.env
Copy-Item BookStores-frontend/.env.example BookStores-frontend/.env
Copy-Item BookStores-admin/.env.example BookStores-admin/.env
```

Điền `DATABASE_URL`, các secret JWT và thông tin bootstrap Admin trong `BookStores-backend/.env`. Google OAuth, VNPay, Cloudinary và Resend là các tích hợp tùy chọn; thêm thông tin tương ứng nếu muốn sử dụng. Frontend cần `VITE_GOOGLE_CLIENT_ID` để bật đăng nhập Google.

### 2. Cài dependency, tạo Prisma Client và khởi tạo database

```powershell
cd BookStores-backend
npm ci
npm run db:generate
npm run db:migrate
npm run db:seed
```

Chạy `npm run db:seed` trên database local sẽ nạp dữ liệu mẫu của dự án và tài khoản quản trị theo cấu hình bootstrap trong `.env`.

### 3. Cài dependency cho giao diện

Mở hai terminal riêng:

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

Khởi chạy backend bằng terminal thứ tư:

```powershell
cd BookStores-backend
npm run dev
```

Mở Storefront tại `http://localhost:5173` và Admin tại `http://localhost:5174`. API mặc định ở `http://localhost:4000/api/v1`.

## Kiểm tra và CI

Các lệnh kiểm tra tại từng ứng dụng:

```sh
npm run typecheck
npm run build
```

Workflow tại `.github/workflows/ci.yml` chạy ba job song song cho Backend, Storefront và Admin khi push hoặc tạo pull request vào `main`. Job Backend tạo Prisma Client trước khi kiểm tra kiểu và build.

## Triển khai

- Triển khai Backend như một Node.js service, cấp PostgreSQL managed và thiết lập các biến môi trường production; chạy `npm run db:deploy` trước khi mở lưu lượng.
- Build Storefront và Admin thành static assets bằng `npm run build`, sau đó phục vụ trên static hosting/CDN. Cấu hình API URL production qua biến `VITE_API_BASE_URL` lúc build.
- Cấu hình CORS, HTTPS và domain cookie phù hợp với domain thực tế của các ứng dụng. Thiết lập callback/origin cho Google OAuth, VNPay return URL và VNPay IPN URL nếu bật các tích hợp này.
- Repository này mới cung cấp mã nguồn và CI; chưa triển khai lên môi trường production.
