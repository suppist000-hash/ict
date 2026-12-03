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

- API đơn hàng hiện chỉ cung cấp lịch sử theo khách hàng, chưa có endpoint liệt kê toàn bộ đơn. Giao diện ghép lịch sử của các khách để tạo danh sách tổng.
- Schema đơn hàng chưa có trạng thái, thuế hoặc giảm giá. Giao diện hiển thị trạng thái “Đã tạo”; thuế/giảm giá được để là chưa hỗ trợ.
- Khách mới tháng này được tính từ `createdAt` nếu database trả về trường đó.
