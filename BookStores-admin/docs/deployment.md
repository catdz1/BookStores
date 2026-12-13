# Triển khai Admin Portal

Hướng dẫn build Admin Portal thành static site trên Vercel hoặc Netlify và kết nối tới Backend đã triển khai. Đây là tài liệu chuẩn bị; dự án chưa được deploy production.

## Cấu hình hosting

Chọn thư mục `BookStores-admin` làm **Root Directory** của project.

| Thiết lập | Giá trị |
| --- | --- |
| Node.js | 22 trở lên |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |

Trên Vercel, cấu hình Root Directory là `BookStores-admin`. Trên Netlify, đặt Base directory là `BookStores-admin`; publish directory là `dist`.

## Biến môi trường Admin

Khai báo các biến sau trong phần Environment Variables của hosting cho môi trường cần build:

| Biến | Ví dụ | Ghi chú |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `https://api.example.com/api/v1` | URL public của REST API, gồm `/api/v1`. |
| `VITE_APP_ROLE` | `admin` | Giữ đúng giá trị này để request được nhận diện là Admin Portal. |

Build lại sau mỗi lần thay đổi biến `VITE_`, vì Vite đóng gói chúng vào JavaScript tĩnh. Không khai báo `DATABASE_URL`, JWT secret, VNPay, Cloudinary hay Gmail SMTP credential ở hosting Frontend/Admin; các secret đó chỉ được cấu hình trong môi trường Backend.

## Cấu hình Backend, CORS và phiên đăng nhập

Backend phải cho phép origin chính xác của Admin Portal, không kèm đường dẫn và không dùng wildcard khi bật cookie credentials:

```env
ADMIN_ORIGIN=https://admin.example.com
STOREFRONT_ORIGIN=https://books.example.com
CORS_ORIGINS=https://admin.example.com,https://books.example.com
```

Đặt `ADMIN_ORIGIN` bằng domain Admin thực tế. `CORS_ORIGINS` là danh sách origin phân cách bằng dấu phẩy; cập nhật cả hai ứng dụng khi domain đổi. `FRONTEND_URL` trong cấu hình Backend là biến tương thích cũ cho origin Storefront.

Admin gửi request với credentials và xác thực qua HttpOnly cookie. Với cấu hình cookie hiện tại `SameSite=Lax`, nên bố trí Admin và API dưới cùng một site (ví dụ `admin.example.com` và `api.example.com`) và bật HTTPS. Nếu hosting đặt API ở một site khác, cần điều chỉnh chính sách cookie Backend sang `SameSite=None; Secure` trước khi dùng cross-site cookie.

## Điều hướng SPA

Admin dùng React Router. Cấu hình hosting rewrite các đường dẫn ứng dụng về `/index.html`, để các URL như `/orders/:id`, `/books/:id/edit` và `/settings` vẫn mở được khi tải lại trực tiếp.

- **Netlify:** thêm rule `/* /index.html 200` vào cấu hình redirects của site.
- **Vercel:** thêm rewrite cho các route chưa phải static asset về `/index.html` trong project configuration.

## Kiểm tra trước khi phát hành

- Mở `VITE_API_BASE_URL` từ trình duyệt và xác nhận API health check trả lời.
- Xác nhận `ADMIN_ORIGIN` khớp chính xác domain production và domain có trong `CORS_ORIGINS`.
- Đăng nhập bằng tài khoản role `ADMIN`; kiểm tra cookie được gửi qua HTTPS và các deep link tải lại được.
- Giữ mọi secret trong Backend secret manager; chỉ `VITE_API_BASE_URL` và `VITE_APP_ROLE` được đặt ở build environment của Admin.
