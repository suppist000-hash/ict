# Salesflow frontend

Frontend tĩnh dùng HTML/CSS/JavaScript thuần, kết nối đến NestJS API trên cổng `3000`.

## Chạy local

1. Khởi động MongoDB và backend từ thư mục gốc theo hướng dẫn trong `../README.md`.
2. Mở một Terminal khác, chạy:

   ```bash
   cd frontend
   python3 -m http.server 5173
   ```

3. Mở <http://localhost:5173>.

Đăng ký tài khoản hoặc đăng nhập. Token chỉ lưu trong local storage của trình duyệt. Đăng xuất sẽ xóa token.


## Kết nối API

Frontend tự dùng hostname của trang đang mở để tạo địa chỉ API, ví dụ `http://localhost:3000/api` hoặc `http://127.0.0.1:3000/api`. Backend cho phép CORS từ `localhost:5173` và `127.0.0.1:5173`. Để đổi địa chỉ API thủ công, mở DevTools Console trên trang và chạy:

```js
localStorage.setItem('salesflow_api', 'http://localhost:3000/api');
location.reload();
```

Sau khi đổi địa chỉ, tải lại trang. Nếu API không truy cập được, giao diện sẽ hiện thông báo kèm địa chỉ đang được gọi.

## Giới hạn theo API hiện có

- Lịch sử đơn hiện được tải từ API theo từng khách hàng (`GET /orders/customer/:id`, chỉ Owner). Danh sách và tìm kiếm trong giao diện áp dụng trên các đơn đã tải. API hiện có chưa liệt kê toàn bộ đơn hoặc đơn khách vãng lai.
- API hiện có chưa hỗ trợ sửa hoặc hủy đơn; giao diện chỉ xem chi tiết và tạo đơn.
- Danh sách khách hỗ trợ phân trang, tìm theo tên/số điện thoại/email và ngừng/khôi phục khách qua các API Customers hiện có; lịch sử đơn vẫn được giữ.
- Khách mới tháng này được tính từ `createdAt` nếu database trả về trường đó.
- Số lượng tồn được thay đổi qua nút **Kho** trên từng sản phẩm: Staff và Owner có thể ghi nhận nhập hàng; Owner có thể điều chỉnh tăng/giảm với lý do và xem lịch sử biến động. Form sửa sản phẩm chỉ cập nhật thông tin sản phẩm, không sửa trực tiếp tồn kho.
- Owner có thể tạo tài khoản nhân viên bằng nút **Tạo nhân viên** trên thanh trên cùng. Hiện API chưa có danh sách nhân viên để hiển thị.
- Trang sản phẩm cho Owner quản lý danh mục, lọc còn hàng/sắp hết/hết hàng, xem sản phẩm đã ngừng bán và khôi phục sản phẩm. Staff chỉ xem sản phẩm đang kinh doanh và nhập kho; Owner có thể điều chỉnh kho kèm lý do và xem lịch sử biến động.
