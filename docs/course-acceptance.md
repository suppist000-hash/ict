# Hướng dẫn và nghiệm thu dự án khóa học

## Khởi động

1. Chạy `docker compose up -d --wait`, cài dependencies rồi chạy `npm run start:dev`.
2. Nếu cơ sở dữ liệu chưa có Owner, mở Swagger ở `/api/docs` và tạo Owner qua `POST /api/auth/register`.
3. Mở `/ict/` và đăng nhập. Owner tạo Staff ở **Nhân viên**, cung cấp mật khẩu tạm cho người thử. Staff đổi mật khẩu rồi đăng nhập lại.
4. Dùng tài khoản và dữ liệu giả cho demo. Tên cửa hàng trên hóa đơn lấy từ `STORE_NAME`.

## Dùng các chức năng chính

| Trang | Cách thao tác |
| --- | --- |
| Tổng quan | Owner xem bốn KPI, chọn điểm trên đường doanh số để đọc ngày và tiền, xem tỷ trọng tồn kho trong chú giải. Staff xem hai KPI về sản phẩm. |
| Danh mục | Owner thêm, đổi tên và xóa danh mục trống. Mở trang sản phẩm để thấy tên mới trong form và bộ lọc. |
| Sản phẩm và kho | Owner thêm, sửa, chuyển sản phẩm vào danh sách đã xóa hoặc khôi phục. Lịch sử biến động và thông tin trong đơn cũ vẫn được giữ. Tìm theo tên/SKU rồi lọc danh mục và trạng thái. Mở **Xem kho** để nhập hàng. Owner điều chỉnh có lý do và lọc lịch sử. Tổng quan cảnh báo cả hàng **Sắp hết** và **Hết hàng**. |
| Khách hàng | Tìm, thêm hoặc sửa. Khi tạo hoặc sửa hồ sơ, hệ thống từ chối số điện thoại đã thuộc khách khác, kể cả khách đã ẩn. Owner xem lịch sử, ẩn hồ sơ khỏi màn bán hàng và hiện lại khi cần. |
| Bán hàng | Tìm khách khi gõ. Nếu rỗng, bấm **Thêm khách hàng** hoặc dùng khách vãng lai. Thêm sản phẩm, điền số lượng, chọn thanh toán, hoàn tất. Nếu thiếu hàng, sửa lượng dựa trên tồn API trả về. |
| Đơn hàng | Lọc theo mã, tên khách, ngày và trạng thái; danh sách có cả khách vãng lai. Bấm mã đơn để mở chi tiết. Owner có thể sửa hoặc hủy đơn; tồn kho phải khớp sau mỗi thao tác. Chọn **In A4** hoặc **In khổ 80 mm** cho đơn hoàn tất. |
| Báo cáo | Owner chọn ngày/tuần/tháng và phạm vi, xem tổng, tải CSV từ bảng đang hiển thị. Chọn kỳ 7 ngày, 30 ngày hoặc tùy chỉnh cho top sản phẩm. |
| Tài khoản | Cả hai vai trò có thể đổi mật khẩu của mình. Owner tạo, đặt lại mật khẩu tạm và vô hiệu hóa Staff tại **Nhân viên**. |

## Kịch bản demo

1. Owner tạo danh mục và sản phẩm, sau đó tạo Staff.
2. Staff đăng nhập bằng mật khẩu tạm, đổi mật khẩu và đăng nhập lại. Nhập 5 sản phẩm vào kho.
3. Staff thử tìm một khách chưa có, thêm khách ngay từ màn bán hàng và tạo đơn mua 2 sản phẩm bằng chuyển khoản. Kiểm tra hóa đơn hiển thị số tiền, phương thức và khổ in.
4. Staff thử tạo đơn vượt lượng hàng còn, xác nhận đơn bị chặn và tồn giữ nguyên.
5. Owner xem lịch sử khách, lịch sử kho, tổng quan và báo cáo. Tải CSV, kiểm tra tổng và tiếng Việt. Ẩn hồ sơ khách rồi kiểm tra màn bán hàng và lịch sử đơn cũ.
6. Owner vô hiệu hóa Staff. Kiểm tra trạng thái tài khoản và phiên đăng nhập bị thu hồi.

## Mẫu ghi kết quả UAT và usability

Mỗi người thử tự làm nhiệm vụ. Dùng mã người thử thay cho họ tên, email hoặc mật khẩu trong báo cáo.

| Người thử | Vai trò | Nhiệm vụ | Kết quả thực tế | Mức độ lỗi và bằng chứng |
| --- | --- | --- | --- | --- |
| U01 | Owner | Danh mục, KPI, báo cáo CSV, tài khoản Staff | Chưa thực hiện | |
| U02 | Staff | Nhập kho, tìm hoặc thêm khách, tạo đơn và in | Chưa thực hiện | |
| U03 | Staff hoặc người dùng mới | Tìm SKU/tồn thấp, tra đơn, xử lý tình huống thiếu hàng | Chưa thực hiện | |

Lỗi khiến không thể bán hàng, sai tiền/tồn kho hoặc truy cập vượt quyền cần được ưu tiên sửa trước buổi review. Với mỗi lỗi, ghi bước tái hiện, ảnh chụp đã che dữ liệu riêng, người xử lý, kết quả chạy lại và trạng thái. Duyệt tiếng Việt, thao tác bàn phím, màn nhỏ và hai khổ in.

## Bằng chứng kỹ thuật và ký duyệt

- `npm run test:integration` kiểm thử API, quyền truy cập và tính nhất quán giao dịch.
- `npm run test:postman` chạy collection ở [test/postman](../test/postman/ict-sales.postman_collection.json) trên database tạm.
- `npm run test:e2e` chạy Cypress qua giao diện, kiểm tra hóa đơn, rồi đo từ thao tác mở trang đến khi dashboard/báo cáo hiện dữ liệu. Dữ liệu mẫu có 5.000 đơn và 201 sản phẩm.
- Lượt kiểm tra trên máy phát triển đạt toàn bộ test tích hợp, 5 kiểm tra Postman và 2 kịch bản Cypress. Cypress đo dashboard 806 ms, báo cáo 726 ms và kiểm tra màn hình rộng 390 px. Đây là số đo trên mẫu, phụ thuộc máy chạy.
- Hai nút in được kiểm tra trong trình duyệt và kiểm tra chiều rộng nội dung cho cuộn 80 mm. Cần xác nhận thêm với máy in và cấu hình giấy dùng trong demo.
- Rà phụ thuộc bằng `npm audit --omit=dev` vẫn có cảnh báo mức High. Trạng thái này cần được xem riêng trước khi kết luận ổn định để phát hành.
- Demo đã diễn tập: ___
- Các lỗi Critical/High đang mở và quyết định xử lý: ___
- Quyết định nghiệm thu của PO, người xác nhận, ngày và bằng chứng: ___

Các mục bỏ trống cần người thử và PO xác nhận. Kết quả tự động là bằng chứng bổ sung cho buổi nghiệm thu.
