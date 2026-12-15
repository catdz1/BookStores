# BookStores Storefront

Website dành cho độc giả, xây dựng bằng React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Zustand, Axios, React Hook Form và Zod.

## Chức năng

- Trang chủ, tìm kiếm/lọc catalog, chi tiết sách, đánh giá đã mua, sách yêu thích và Góc biên tập.
- Đăng ký/đăng nhập, Google OAuth, hồ sơ, đổi mật khẩu, địa chỉ giao hàng và lịch sử đơn.
- Giỏ hàng và checkout COD/VNPay; khách chọn địa chỉ GHN ba cấp. Báo giá hiển thị dịch vụ GHN toàn quốc và, tại Hà Nội, lựa chọn giao hỏa tốc Lalamove/AhaMove cùng cước và thời gian dự kiến.
- Trang trả kết quả VNPay gọi Backend để hiển thị trạng thái thanh toán/hủy. Trang storefront đọc cài đặt công khai, gồm phí giao hàng và bảo trì.

## Yêu cầu và chạy local

Cần Node.js 22+, npm và Backend đang chạy tại `http://localhost:4000`.

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

Vite mặc định chạy tại `http://localhost:5173`.

## Cấu hình

```dotenv
VITE_API_BASE_URL=http://localhost:4000/api/v1
VITE_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>
```

Chỉ đặt cấu hình công khai có prefix `VITE_` tại đây. Không đưa Gmail SMTP, VNPay secret, Cloudinary secret, JWT secret hoặc database URL vào bundle frontend. Bí mật được cấu hình ở Backend.

## Scripts

| Lệnh | Mục đích |
| --- | --- |
| `npm run dev` | Chạy Vite development server |
| `npm run test:copy` | Kiểm tra một số nội dung giao diện |
| `npm run typecheck` | Kiểm tra TypeScript |
| `npm run build` | Kiểm tra kiểu và build `dist/` |
| `npm run preview` | Xem thử bản build |

Xem [hướng dẫn triển khai](docs/deployment.md) và README gốc để chạy toàn bộ monorepo.
