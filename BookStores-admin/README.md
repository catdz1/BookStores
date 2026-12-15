# Hiệu Sách Văn Chương — Admin Portal

Cổng quản trị độc lập dùng React, TypeScript và Vite, gọi REST API của `BookStores-backend`. Admin chạy trên cổng **5174** và chỉ tài khoản có role `ADMIN` được truy cập.

## Chức năng

- Dashboard và biểu đồ doanh thu/số đơn theo tuần, tháng, năm; doanh thu và đơn hoàn thành chỉ tính đơn `DELIVERED`.
- Quản lý catalog, giá, ảnh, tồn kho, thể loại, khách hàng, đơn hàng và Góc biên tập.
- Theo dõi đơn tự làm mới định kỳ; cảnh báo đơn VNPay tự hủy. Quản lý nhà vận chuyển, xem mã vận đơn/liên kết theo dõi và đồng bộ trạng thái GHN, Lalamove hoặc AhaMove qua API chung.
- Cấu hình cửa hàng, vận chuyển, thanh toán, ngưỡng tồn kho và lịch bảo trì.
- Xem trạng thái Gmail SMTP và gửi email kiểm thử từ trang Cài đặt.

## Yêu cầu và chạy local

Cần Node.js 22+, npm, Backend tại `http://localhost:4000` và tài khoản Admin đã bootstrap trong Backend.

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

Vite chạy tại `http://localhost:5174`.

## Cấu hình

```dotenv
VITE_API_BASE_URL=http://localhost:4000/api/v1
VITE_APP_ROLE=admin
```

Không đặt `DATABASE_URL`, JWT secret, Gmail App Password, VNPay secret hay Cloudinary secret trong ứng dụng Admin. Mọi biến `VITE_` được đưa vào bundle trình duyệt.

Tài khoản quản trị được bootstrap từ các placeholder `BOOTSTRAP_ADMIN_EMAIL` và `BOOTSTRAP_ADMIN_PASSWORD` trong cấu hình Backend; không có mật khẩu Admin thật được lưu trong tài liệu này. Gmail SMTP được cấu hình ở Backend bằng App Password Google, không phải mật khẩu đăng nhập thông thường.

## Scripts

| Lệnh | Mục đích |
| --- | --- |
| `npm run dev` | Chạy Vite cố định tại cổng 5174 |
| `npm run typecheck` | Kiểm tra TypeScript |
| `npm run build` | Kiểm tra kiểu và build `dist/` |
| `npm run preview` | Xem trước bản build |

Admin hiện không khai báo test script riêng. Xem [hướng dẫn triển khai](docs/deployment.md) và README gốc để cấu hình monorepo.
