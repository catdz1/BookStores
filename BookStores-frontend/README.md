# BookStores Storefront

Website bán sách và không gian quản trị BookStores. Frontend được viết bằng React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Zustand, Axios, React Hook Form và Zod.

## Yêu cầu

- Node.js 24 LTS và npm
- API BookStores đang chạy (xem repository backend)
- Google OAuth Client ID nếu muốn bật nút đăng nhập Google

## Chạy local

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

Mở URL Vite hiển thị trong terminal (mặc định `http://localhost:5173`). Đặt `VITE_API_BASE_URL` là base path API, mặc định `http://localhost:4000/api/v1`. Nếu dùng Google Login, đặt cùng OAuth Client ID như backend trong `VITE_GOOGLE_CLIENT_ID`.

## Lệnh dự án

| Lệnh | Mục đích |
| --- | --- |
| `npm run dev` | Chạy máy chủ phát triển Vite |
| `npm run lint` | Kiểm tra ESLint |
| `npm run typecheck` | Kiểm tra TypeScript |
| `npm run build` | Tạo website production trong `dist/` |
| `npm run preview` | Xem thử bản build local |

## Tính năng

- Trang chủ, danh mục, tìm kiếm/lọc/sắp xếp, chi tiết sách và sách liên quan.
- Đăng ký, đăng nhập, Google OAuth, đặt lại mật khẩu và tài khoản cookie session.
- Giỏ hàng khách được lưu trên trình duyệt và hợp nhất sau đăng nhập; checkout đọc báo giá do API tính.
- COD và chuyển sang VNPay; trang return tra trạng thái từ backend.
- Hồ sơ, địa chỉ, đơn hàng và hủy đơn theo trạng thái cho phép.
- Quản trị sách, tồn kho, danh mục, đơn hàng, mã ưu đãi và tài khoản/role.

## Bảo mật cấu hình

Frontend chỉ nhận biến có prefix `VITE_`; không đặt VNPay, Cloudinary, Resend, JWT hay database secret vào biến frontend. Những giá trị `VITE_` được đóng gói công khai trong JavaScript. File `.env` và credential được `.gitignore` loại trừ; chỉ commit `.env.example`.

Xem [hướng dẫn triển khai frontend](docs/deployment.md) cùng hướng dẫn backend để cấu hình HTTPS, origin và cookie session giữa hai ứng dụng.
