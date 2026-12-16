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
- `27018`: cổng MongoDB Docker được ánh xạ ra máy để backend và MongoDB Compass kết nối.
- `MONGO_URI=mongodb://127.0.0.1:27018/sales_order?directConnection=true` kết nối database `sales_order`.

Compose chạy MongoDB dưới dạng replica set một nút để hỗ trợ giao dịch. Chạy lại
`docker compose up -d --wait` sau khi cập nhật code. MongoDB dùng volume
`mongo_data` để giữ dữ liệu sau khi dừng container. Bản local này không cấu hình
tài khoản database. Mật khẩu đăng nhập ứng dụng được hash và salt riêng trong collection user.

### Kết nối bằng MongoDB Compass

1. Mở MongoDB Compass, chọn **New Connection**.
2. Nhập URI sau vào ô **URI**:

   ```text
   mongodb://127.0.0.1:27018/?directConnection=true
   ```

3. Chọn **Connect** hoặc **Save & Connect**.
4. Mở database `sales_order` trong danh sách database.

MongoDB local không bật xác thực, nên không cần nhập username hoặc password.
Giữ `directConnection=true`: replica set trong Docker quảng bá cổng nội bộ
`27017`, còn Compass kết nối từ máy qua cổng `27018`.

Kiểm tra database: `docker compose ps`. Xem log database: `docker compose logs -f mongo`.
Dừng MongoDB: `docker compose down` (giữ dữ liệu). Docker mặc định dùng cổng host
`27018` để tách khỏi MongoDB cài trực tiếp trên máy; nếu đổi `MONGO_PORT` trong
`.env`, hãy đổi cổng tương ứng trong `MONGO_URI`. Cổng bên trong container vẫn là `27017`.

Nếu chạy backend trong cùng Compose, dùng `mongodb://mongo:27017/sales_order?directConnection=true`.

## Chạy frontend

Trước tiên, khởi động MongoDB và backend theo hướng dẫn ở trên. Mở một Terminal
khác tại thư mục gốc dự án, rồi chạy:

```bash
cd frontend
python3 -m http.server 5173
```

Mở <http://localhost:5173> trên trình duyệt. Frontend mặc định kết nối đến API
tại `http://localhost:3000/api`. Đăng ký tài khoản hoặc đăng nhập để sử dụng.
Giữ Terminal đang chạy server frontend mở trong lúc sử dụng; nhấn `Ctrl+C` để
dừng server.

## API theo user story

Mọi đường dẫn dưới đây có tiền tố `/api`.

| User story | API và hành vi |
| --- | --- |
| US-01 | `POST /auth/login` trả JWT và role. `GET /auth/me` đọc role hiện tại. `POST /auth/logout` hủy phiên hiện tại. Đăng nhập lại nếu đang dùng JWT phát hành trước bản cập nhật. |
| US-02, US-04 | Owner tạo và sửa sản phẩm qua `POST /products` và `PATCH /products/:id`. Tạo sản phẩm cần tên, danh mục hiện có, giá và SKU duy nhất. `DELETE /products/:id` chuyển `recordStatus` sang `DELETED`, giữ nguyên sản phẩm, lịch sử kho và đơn cũ. `GET /products?recordStatus=DELETED` liệt kê sản phẩm đã xóa; `PATCH /products/:id/restore` đặt lại `recordStatus=ACTIVE`. `active` tiếp tục biểu thị trạng thái kinh doanh (`true`/`false`), tách biệt với trạng thái lưu trữ. |
| US-03, cảnh báo tồn kho | `GET /products?search=key&category=Accessories&status=Low`. Tìm theo tên/SKU, kết hợp các bộ lọc. Kết quả có giá, tồn kho, `status` và `lowStockAlert`. Hết hàng là `Out`, hàng còn và bằng hoặc dưới ngưỡng là `Low`, còn lại là `Current`. Mặc định chỉ hiện sản phẩm đang bán và chưa xóa. Dùng `active=false` để xem sản phẩm ngừng bán; `recordStatus=DELETED` để xem sản phẩm đã xóa. |
| US-05, US-06 | `POST /products/:id/stock/receive` nhận `quantity` nguyên dương. Owner dùng `POST /products/:id/stock/adjust` với `quantity` có dấu và `reason` bắt buộc. |
| US-08, US-09 | `GET /customers?search=an&page=1&limit=20` tìm theo tên, điện thoại hoặc email và trả `items`, `total`, `page`, `limit`, `totalPages`. `POST /customers` và `PATCH /customers/:id` lưu khách. Tên và số điện thoại bắt buộc. Số điện thoại chỉ nhận chữ số. Nếu số này thuộc khách khác, kể cả hồ sơ đã ẩn, API trả HTTP 409 với mã `DUPLICATE_PHONE` và không lưu thay đổi. Email có thể để trống và phải duy nhất nếu có. |
| US-10 | `GET /orders` liệt kê đơn có khách và khách vãng lai, hỗ trợ phân trang, lọc mã, tên khách, ngày và trạng thái. Tham số `search` tìm theo mã đơn hoặc tên khách. `GET /orders/customer/:id` lấy lịch sử theo khách. |
| US-11, trừ tồn kho | `POST /orders` hỗ trợ khách vãng lai và tự tính thành tiền, tổng tiền, mã đơn. Nếu số lượng vượt tồn kho, phản hồi 409 kèm `availableQuantity`. Lưu đơn, trừ kho và ghi biến động cùng commit hoặc rollback. Owner dùng `PATCH /orders/:id` sửa khách, phương thức thanh toán, mặt hàng; tồn kho được điều chỉnh cùng giao dịch. Giá của dòng hàng cũ được giữ, dòng mới dùng giá hiện tại. |
| Đơn hàng | Owner dùng `POST /orders/:id/cancel` để hủy đơn, ghi lý do tùy chọn và hoàn tồn kho. Đơn hủy vẫn được giữ trong lịch sử, không tính vào doanh thu và không thể in hóa đơn. |
| US-20 | `GET /categories` cấp danh sách cho form và bộ lọc. Owner tạo, đổi tên, xóa qua `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id`. Tên duy nhất không phân biệt hoa thường. Danh mục có sản phẩm không thể xóa. |
| US-22 | Owner xem `GET /products/:id/stock/movements?from=2026-11-01&to=2026-11-30`. Kết quả mới nhất trước, có ngày, số lượng có dấu, loại, lý do và ID người thao tác. Ngày không kèm giờ dùng UTC, bao gồm cả ngày kết thúc. |
| US-21 | `POST /auth/change-password` dùng `currentPassword` và `newPassword` từ 8 ký tự. Đổi xong cần đăng nhập lại. |
| US-25 | Owner dùng `PATCH /customers/:id/status` với `{"active":false}` để ẩn hồ sơ khỏi màn bán hàng và `{"active":true}` để hiện lại. Lịch sử đơn vẫn truy cập được. Owner xem hồ sơ ẩn qua `GET /customers?active=false`. |
| US-26 | Owner dùng `GET/POST /auth/staff`, `POST /auth/staff/:id/reset-password` và `POST /auth/staff/:id/deactivate` để vô hiệu hóa tài khoản và thu hồi các phiên đăng nhập. Staff mới hoặc vừa được đặt lại mật khẩu phải đổi mật khẩu trước khi dùng nghiệp vụ. |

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
