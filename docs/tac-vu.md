# Chi tiết tác vụ T-005

> Chỉ ghi điều tài liệu khác chưa nói: ranh giới, thứ tự làm, cách kiểm tra. Tiêu chí nghiệm thu ở [đặc tả](dac-ta.md), bảng và API ở [du-lieu-api.md](du-lieu-api.md), luồng xử lý ở [kien-truc.md](kien-truc.md).
> Tác vụ xong thì xóa mục của nó ở đây. Bằng chứng nằm ở `bang-chung/`.

**Áp dụng chung:**
- Trước T-006 chưa có ghép thiết bị và PIN. Danh tính lấy theo QD-42.
- Gặp phần thuộc tác vụ sau thì server từ chối bằng `VALIDATION_FAILED`, không làm nửa vời: `vietqr` (T-015), `soldOffline` và `ticketPrinted` (T-011), giảm giá khác 0 (T-010).
- Khóa trong `errors` của `VALIDATION_FAILED` có ba kiểu viết (`CallNumber`, `$.soldAt`, `payment.cashTendered`). Trang web chỉ dựa vào `code`. Cần dựa vào khóa thì thống nhất ở server trước.
- Phần nhìn theo mục "Phần nhìn" của `man-hinh.md`, chủ dự án đã duyệt (QD-45). Màn hình mới dùng lại.
- Test ghi dữ liệu chỉ chạy trên database riêng (`ApiFixture`, hoặc `bvl_e2e` cho test đầu cuối), không đụng database dev `bvl`.

## T-005: Gọi số, tự hoàn tất, thử tại quán

**Kết quả:** trang `/display` cho TV, đơn "Sẵn sàng" tự "Hoàn tất", và một buổi thử có ghi lại.

**Làm rõ:**
- Trang dùng lại `GET /api/orders/active` và hub của T-004. Phần tải đơn, giờ server và nối hub nằm ở `apps/web/src/kds/store.ts`, tách ra dùng chung.
- Việc chạy nền chuyển trạng thái bằng một câu `update` có điều kiện thời gian, nên chạy trùng cũng vô hại. Lấy giờ của database.
- **Thử tại quán khi chưa có deploy** (T-022 chờ NM-9): một laptop chạy ứng dụng và mở `/pos` ở `127.0.0.1`, tablet và TV mở `/kds` và `/display` qua `http://<IP laptop>`. POS phải nằm trên laptop, vì qua HTTP trình duyệt tắt `crypto.randomUUID` và service worker. `/kds` và `/display` không được dùng hai thứ đó. Chỉ mở cổng trang web ra mạng nội bộ, API và database vẫn ở `127.0.0.1`. Ghi cách chạy vào `README.md`. Chỉ dùng dữ liệu mẫu, không nhận tiền thật, vì chưa có đăng nhập.

**Test phải có:** GS-1 gồm khớp KDS trong 2 giây và tự hoàn tất đúng số phút cấu hình, GS-2 gồm hub đứt và quá 30 giây không tải lại được, API khởi động lại thì chạy ngay một lượt.

**Buổi thử:** chủ dự án bán 10 đơn mẫu, một người pha, một người nhìn TV. Ghi lại số chạm mỗi đơn, chỗ bấm nhầm, chữ đọc được từ xa không, thời gian đơn lên KDS. **Cần chủ dự án tham gia**, nên phần máy làm xong thì báo và hẹn.
