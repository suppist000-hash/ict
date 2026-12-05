# Sales Order API

Giao diện thực hành chạy tại [http://127.0.0.1:3000/ict/](http://127.0.0.1:3000/ict/).
Xem [hướng dẫn dùng, kịch bản demo và mẫu UAT](docs/course-acceptance.md) và
[công thức KPI, backlog Sprint 3](docs/reporting.md).

## Swagger UI

Sau khi chạy `npm run start:dev`, mở `http://localhost:3000/api/docs`
(thay `3000` nếu bạn đổi `PORT`). OpenAPI JSON: `/api/docs-json`.

1. Dùng **Try it out** → **Execute** tại `POST /api/auth/register` để tạo tài khoản.
   API này khởi tạo Owner đầu tiên. Owner tạo nhân viên qua `POST /api/auth/staff`.
2. Gọi `POST /api/auth/login`, sao chép giá trị `accessToken` trong response.
3. Bấm **Authorize**, dán token (không thêm tiền tố `Bearer `), rồi bấm **Authorize**.
4. Tạo danh mục, sản phẩm và khách hàng. Khi tạo đơn, dùng ID sản phẩm thực tế
   và bỏ qua `customerId` nếu là khách vãng lai. Chọn `paymentMethod` là
   `cash`, `card` hoặc `bank_transfer`.

Swagger có body mẫu, các trường bắt buộc và body cập nhật từng phần cho PATCH.
Các DTO cập nhật kiểm tra kiểu dữ liệu và trả lỗi nếu có trường ngoài khai báo.

Backend độc lập cho đồ án, viết bằng NestJS và MongoDB. Không thuộc dự án FPT.

## Chạy backend trên máy, MongoDB trong Docker

Mở Docker Desktop trước, sau đó chạy trong thư mục project (PowerShell):

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d --wait
npm install
npm run start:dev
```

`main.ts` tự đọc `.env` bằng `dotenv/config` trước khi khởi tạo các module.
Đổi `JWT_SECRET` trong `.env` thành một chuỗi bí mật riêng.

- `PORT=3000`: cổng HTTP của backend. API: `http://localhost:3000/api`.
- `27017`: cổng MongoDB, được Docker ánh xạ ra máy để backend và MongoDB Compass kết nối.
- `MONGO_URI=mongodb://127.0.0.1:27017/sales_order?directConnection=true` kết nối database `sales_order`.

Compose chạy MongoDB dưới dạng replica set một nút để hỗ trợ giao dịch. Chạy lại
`docker compose up -d --wait` sau khi cập nhật code. MongoDB dùng volume
`mongo_data` để giữ dữ liệu sau khi dừng container. Bản local này không cấu hình
tài khoản database. Mật khẩu đăng nhập ứng dụng được hash và salt riêng trong collection user.

Kiểm tra database: `docker compose ps`. Xem log database: `docker compose logs -f mongo`.
Dừng MongoDB: `docker compose down` (giữ dữ liệu). Nếu máy đã có MongoDB chiếm
cổng `27017`, đổi mapping thành `127.0.0.1:27018:27017`, rồi đổi `MONGO_URI` dùng cổng `27018`.

Nếu chạy backend trong cùng Compose, dùng `mongodb://mongo:27017/sales_order?directConnection=true`.

## API theo user story

Mọi đường dẫn dưới đây có tiền tố `/api`.

| User story | API và hành vi |
| --- | --- |
| US-01 | `POST /auth/login` trả JWT và thông tin vai trò. `GET /auth/me` đọc vai trò hiện tại. `POST /auth/logout` hủy phiên hiện tại. |
| US-02, US-04 | Owner tạo và sửa sản phẩm qua `POST /products` và `PATCH /products/:id`. Tạo sản phẩm cần tên, danh mục hiện có, giá và SKU duy nhất. `DELETE /products/:id` ngừng bán và giữ lịch sử. |
| US-03, US-07 | `GET /products?search=key&category=Accessories&status=Low`. Tìm theo tên/SKU, kết hợp các bộ lọc. Kết quả có giá, tồn kho, `status` và `lowStockAlert`. Hết hàng là `Out`, hàng còn và bằng hoặc dưới ngưỡng là `Low`, còn lại là `Current`. Mặc định chỉ hiện sản phẩm đang bán. Dùng `active=false` để xem sản phẩm đã ngừng bán. |
| US-05, US-06 | `POST /products/:id/stock/receive` nhận `quantity` nguyên dương. Owner dùng `POST /products/:id/stock/adjust` với `quantity` có dấu và `reason` bắt buộc. |
| US-08, US-09 | `POST /customers` và `PATCH /customers/:id` lưu khách. Tên và điện thoại bắt buộc khi tạo. Số trùng trả `warnings[].code=DUPLICATE_PHONE` trong phản hồi thành công. UI có thể gọi `GET /customers?search=090` khi người dùng nhập và hiện nút thêm khách nếu API trả `[]`. |
| US-10 | Owner xem `GET /orders/customer/:id` để lấy ngày, dòng hàng, tổng tiền theo thứ tự mới nhất. |
| US-11, US-12, US-23 | `POST /orders` hỗ trợ khách vãng lai, bắt buộc phương thức thanh toán và tự tính thành tiền, tổng tiền, mã đơn. Nếu vượt tồn kho, phản hồi 409 kèm `availableQuantity`. Lưu đơn, trừ kho và ghi biến động cùng commit hoặc rollback. |
| US-13–15 | `GET /reports/dashboard` trả KPI theo quyền. Owner xem thêm `GET /reports/sales-trend` và `GET /reports/stock-by-category`. |
| US-16–17, US-24 | Owner gọi `GET /reports/revenue?period=day&from=2026-12-01&to=2026-12-05`, `GET /reports/revenue.csv` với cùng bộ lọc, hoặc `GET /reports/top-products?period=7d`. |
| US-18–19 | `GET /orders?number=SO-&customer=An&from=2026-12-01&page=1&limit=20`, `GET /orders/:id`, `GET /orders/:id/invoice`. Giao diện có hai chế độ in. Đặt tên cửa hàng qua `STORE_NAME`. |
| US-20 | `GET /categories` cấp danh sách cho form và bộ lọc. Owner tạo, đổi tên, xóa qua `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id`. Tên duy nhất không phân biệt hoa thường. Danh mục có sản phẩm không thể xóa. |
| US-22 | Owner xem `GET /products/:id/stock/movements?from=2026-11-01&to=2026-11-30`. Kết quả mới nhất trước, có ngày, số lượng có dấu, loại, lý do và ID người thao tác. Ngày không kèm giờ dùng UTC, bao gồm cả ngày kết thúc. |
| US-21 | `POST /auth/change-password` dùng `currentPassword` và `newPassword` từ 8 ký tự. Đổi xong cần đăng nhập lại. |
| US-25 | Owner dùng `DELETE /customers/:id` để ngừng hoạt động. Khách ẩn khỏi tìm kiếm khi bán và bị từ chối nếu gửi ID khi tạo đơn mới. Xem hồ sơ đã ngừng qua `GET /customers?active=false`. |
| US-26 | Owner dùng `GET/POST /auth/staff`, `POST /auth/staff/:id/reset-password` và `DELETE /auth/staff/:id`. Staff mới hoặc vừa được đặt lại mật khẩu phải đổi mật khẩu trước khi dùng nghiệp vụ. |

Danh mục từ sản phẩm cũ được đưa vào danh sách khi backend khởi động. Lịch sử biến động
kho bắt đầu ghi từ phiên bản này.

Chạy `npm run test:integration` khi replica set đã sẵn sàng. Bài kiểm thử dùng
database tạm và kiểm tra cả hai đơn đồng thời lẫn hoàn tác khi thiếu hàng.
Dùng `TEST_MONGO_URI` để chọn máy chủ kiểm thử khác. `npm run test:postman`
chạy Postman collection trong database tạm. `npm run test:e2e` chạy Cypress và
đo thời gian hiển thị trên bộ dữ liệu mẫu 5.000 đơn, 201 sản phẩm.

Mật khẩu không được trả về từ API. Database lưu `passwordHash` và `passwordSalt`, không lưu field `password`. Validation dùng một file riêng tại `src/common/validation/validation.ts` và được bật trong `main.ts` bằng `ValidationPipe` với whitelist/transform.

## Ví dụ body

```json
{"email":"owner@example.com","name":"Owner","password":"secret123"}
```

```json
{"customerId":"<customerId>","paymentMethod":"cash","items":[{"productId":"<productId>","quantity":2}]}
```
