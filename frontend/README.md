# Salesflow frontend

Frontend tĩnh dùng HTML/CSS/JavaScript thuần, kết nối đến NestJS API tại `http://localhost:3000/api`.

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

Mặc định API ở `http://localhost:3000/api`. Để đổi địa chỉ, mở DevTools Console trên trang và chạy:

```js
localStorage.setItem('salesflow_api', 'http://localhost:3000/api');
location.reload();
```

Backend bật CORS trong `src/main.ts` để cho phép frontend local gọi API.

## Giới hạn theo API hiện có

- API đơn hàng hiện chỉ cung cấp lịch sử theo khách hàng, chưa có endpoint liệt kê toàn bộ đơn. Giao diện ghép lịch sử của các khách để tạo danh sách tổng.
- Schema đơn hàng chưa có trạng thái, thuế hoặc giảm giá. Giao diện hiển thị trạng thái “Đã tạo”; thuế/giảm giá được để là chưa hỗ trợ.
- Khách mới tháng này được tính từ `createdAt` nếu database trả về trường đó.
