# BookStores Admin

Ứng dụng quản trị độc lập cho Hiệu Sách Văn Chương.

## Chạy local

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Vite dùng cố định `http://localhost:5174`. API mặc định là `http://localhost:4000/api/v1`; có thể đổi qua `VITE_API_BASE_URL` trong `.env`.

Đăng nhập bằng tài khoản có role `ADMIN` trong backend. Session dùng HttpOnly cookie; Axios gửi cookie qua `withCredentials`.

## Lệnh kiểm tra

```powershell
npm run typecheck
npm run build
```

Dashboard, books, orders, customers, categories, editorial, and system settings are connected to the backend API. Customer accounts can be created with a generated temporary password; categories and editorial posts support full management. Shipping, COD, email confirmation, and stock-alert preferences are saved in SystemSetting and applied by the backend where supported.
