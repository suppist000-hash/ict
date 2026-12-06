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

- Danh sách đơn tải từ `GET /orders`, gồm đơn có khách và khách vãng lai. Có thể xem chi tiết, lọc trạng thái, chỉnh sửa hoặc hủy đơn (Owner). Khi sửa/hủy, tồn kho được cập nhật cùng giao dịch; đơn hủy được giữ trong lịch sử.
- Danh sách khách hỗ trợ phân trang, tìm theo tên/số điện thoại/email. Owner có thể xóa hồ sơ khách; đơn cũ vẫn giữ dữ liệu lịch sử và khách đã xóa không thể dùng cho đơn mới.
- Khách mới tháng này được tính từ `createdAt` nếu database trả về trường đó.
- Số lượng tồn được thay đổi qua nút **Kho** trên từng sản phẩm: Staff và Owner có thể ghi nhận nhập hàng; Owner có thể điều chỉnh tăng/giảm với lý do và xem lịch sử biến động. Form sửa sản phẩm chỉ cập nhật thông tin sản phẩm, không sửa trực tiếp tồn kho.
- Owner dùng nút **Quản lý nhân viên** trên thanh trên cùng để xem danh sách, tạo tài khoản, đặt lại mật khẩu và xóa nhân viên. Xóa tài khoản sẽ thu hồi các phiên đăng nhập của nhân viên. Nhân viên mới hoặc vừa được đặt lại mật khẩu phải đổi mật khẩu khi đăng nhập.
- Nút **Đổi mật khẩu** mở biểu mẫu đổi mật khẩu. Tài khoản được cấp mật khẩu tạm sẽ phải đổi mật khẩu trước khi truy cập các chức năng bán hàng.
- Owner có trang **Báo cáo** dùng các API Reports: dashboard, xu hướng doanh số 7 ngày, tồn kho theo danh mục, doanh thu theo ngày/tuần/tháng, top 5 sản phẩm trong 7/30 ngày hoặc khoảng ngày tự chọn. CSV doanh thu được tải qua `GET /reports/revenue.csv`. Staff chỉ xem các KPI tồn kho trên dashboard; số liệu doanh thu chỉ hiển thị cho Owner.
- Trang sản phẩm cho Owner quản lý danh mục, lọc còn hàng/sắp hết/hết hàng và xóa sản phẩm. Xóa sản phẩm đồng thời xóa lịch sử biến động kho; thông tin mặt hàng trong đơn cũ vẫn được giữ. Staff chỉ xem sản phẩm đang kinh doanh và nhập kho; Owner có thể điều chỉnh kho kèm lý do và xem lịch sử biến động.
