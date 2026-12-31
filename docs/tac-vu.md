# Chi tiết tác vụ T-024

> Chỉ ghi điều tài liệu khác chưa nói: ranh giới, thứ tự làm, cách kiểm tra. Tiêu chí nghiệm thu ở [đặc tả](dac-ta.md), bảng và API ở [du-lieu-api.md](du-lieu-api.md), luồng xử lý ở [kien-truc.md](kien-truc.md).
> Tác vụ xong thì xóa mục của nó ở đây. Bằng chứng nằm ở `bang-chung/`.

**Áp dụng chung:**
- Trước T-006 chưa có ghép thiết bị và PIN. Danh tính lấy theo QD-42.
- Gặp phần thuộc tác vụ sau thì server từ chối bằng `VALIDATION_FAILED`, không làm nửa vời: `vietqr` (T-015), `soldOffline` và `ticketPrinted` (T-011), giảm giá khác 0 (T-010).
- Khóa trong `errors` của `VALIDATION_FAILED` có ba kiểu viết (`CallNumber`, `$.soldAt`, `payment.cashTendered`). Trang web chỉ dựa vào `code`. Cần dựa vào khóa thì thống nhất ở server trước.
- Phần nhìn theo mục "Phần nhìn" của `man-hinh.md`, chủ dự án đã duyệt (QD-45). Màn hình mới dùng lại.
- Tới khi có HTTPS, `/kds` và `/display` không được dùng `crypto.randomUUID` hay service worker, vì tablet và TV mở qua HTTP.
- Test ghi dữ liệu chỉ chạy trên database riêng (`ApiFixture`, hoặc `bvl_e2e` cho test đầu cuối), không đụng database dev `bvl`.

## T-024: Thử tại quán

**Kết quả:** một buổi thử có ghi lại, trên máy, TV và Wi-Fi thật của quán. Dời từ T-005 (QD-47).

**Trước buổi thử:**
- Hẹn ngày với chủ dự án. Chỉ dữ liệu mẫu, không nhận tiền thật.
- Cách chạy ở `README.md`, mục "Dùng thử tại quán". T-006 bỏ đường dẫn nhận máy mẫu, nên phải sửa mục đó theo cách ghép máy mới.
- Bấm "Xong đơn" hết đơn cũ trên `/kds`, rồi chờ hơn 10 phút để TV trống.

**Lúc thử:** chủ dự án bán 10 đơn mẫu, một người pha, một người nhìn TV. Ghi lại:
- Số chạm mỗi đơn, chỗ bấm nhầm, thời gian đơn lên KDS.
- Chữ trên TV đọc được từ xa không, năm số ba chữ số một hàng có dính nhau không, TV có cắt mất mép màn hình không.
- Máy nào không vào được mạng hay mở không được trang.

Ghi kết quả vào `bang-chung/T-024.md`.
