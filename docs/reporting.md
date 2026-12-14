# Báo cáo và backlog Sprint 3 (EN-06)

Các báo cáo bán hàng dùng ngày Việt Nam (UTC+7), bao gồm cả hai ngày được chọn. Tuần bắt đầu vào thứ Hai. Doanh số tính từ các đơn `COMPLETED` và dùng số tiền đã chốt trên đơn.

| Chỉ số | Công thức |
| --- | --- |
| Tổng sản phẩm | Số sản phẩm đang bán, kể cả sản phẩm hết hàng. |
| Tồn thấp | Số sản phẩm đang bán có `0 < quantity <= lowStockThreshold`. |
| Doanh số hôm nay | Tổng `order.total` của các đơn hoàn tất trong ngày. |
| Tổng doanh thu | Tổng `order.total` của các đơn hoàn tất trên toàn bộ dữ liệu. |
| Xu hướng 7 ngày | Tổng doanh thu mỗi ngày từ hôm nay trừ sáu ngày đến hôm nay. Ngày rỗng có giá trị 0. |
| Tồn kho theo danh mục | Tổng số lượng sản phẩm đang bán theo danh mục. Tỷ trọng là số lượng của danh mục chia tổng tồn. Tổng bằng 0 thì tỷ trọng bằng 0. |
| Doanh thu theo kỳ | Lọc đơn theo khoảng ngày trước rồi nhóm theo ngày, tuần hoặc tháng. Kỳ đầu và cuối có thể chỉ chứa một phần thời gian. |
| Top 5 | Cộng số lượng từng sản phẩm đã bán trong khoảng chọn. Sắp giảm dần theo số lượng, sau đó doanh thu, rồi ID. Doanh thu bằng tổng thành tiền đã lưu trên dòng hàng. |

Staff chỉ nhận KPI về sản phẩm và tồn thấp. Doanh thu tổng hợp, biểu đồ và báo cáo dành cho Owner. Danh sách và hóa đơn của từng đơn vẫn phục vụ tác vụ tra cứu của Staff.

## Backlog và ước lượng đề xuất

Các điểm sau là ước lượng cho báo cáo khóa học, chờ nhóm xác nhận.

| Hạng mục | Điểm | Tiêu chí nghiệm thu |
| --- | ---: | --- |
| US-13 | 3 | KPI khớp dữ liệu mẫu, Staff không nhận doanh thu, dashboard hiển thị dưới 3 giây. |
| US-14 | 2 | Bảy điểm theo thứ tự ngày, ngày rỗng là 0, tooltip có ngày và số tiền. |
| US-15 | 2 | Tổng các phần bằng tồn kho, chú giải hiện danh mục và tỷ trọng. |
| US-16 | 3 | Owner lọc khoảng ngày và nhóm ngày/tuần/tháng. Tổng khớp đơn hoàn tất. Staff nhận 403. |
| US-17 | 2 | CSV khớp bảng đã tải và có UTF-8 BOM cho tiếng Việt. |
| US-18 | 3 | Staff tìm theo mã, khách, ngày, xem trang tiếp theo và mở chi tiết. |
| US-19 | 3 | Hóa đơn đủ tên cửa hàng, mã, ngày, mặt hàng, thanh toán, tổng. Kiểm tra A4 và cuộn 80 mm. |
| US-21 | 2 | Mật khẩu hiện tại đúng, mật khẩu mới từ 8 ký tự, mật khẩu mới đăng nhập được. |
| US-23 | 2 | Đơn mới cần một trong ba phương thức. Danh sách, chi tiết và hóa đơn hiển thị phương thức. |
| US-24 | 3 | Chọn 7 ngày, 30 ngày hoặc tùy chỉnh. Tối đa 5 mặt hàng đã bán và hiện số lượng, doanh thu. |
| US-25 | 2 | Chỉ Owner ẩn hoặc hiện hồ sơ khách khi bán hàng. Lịch sử và đơn cũ vẫn truy cập được. |
| US-26 | 3 | Chỉ Owner quản lý Staff. Tạo, đặt lại mật khẩu tạm và vô hiệu hóa tài khoản để thu hồi phiên đăng nhập. |
| EN-09 | 2 | Owner và Staff thật chạy UAT. Ghi kết quả, diễn tập demo và ký duyệt của PO. |
| EN-10 | 3 | Đạt regression, dashboard/báo cáo dưới 3 giây trên mẫu, duyệt UI và xử lý lỗi Critical/High còn mở. |
