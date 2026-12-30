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
- **Phần máy và phần nhìn đã làm.** Còn buổi thử. Phần tải đơn, giờ server và nối hub dùng chung cho `/kds` và `/display` nằm ở `apps/web/src/activeOrders.ts`.
- **Cách chạy ở quán:** `README.md`, mục "Dùng thử tại quán".
- Tới khi có HTTPS, `/kds` và `/display` không được dùng `crypto.randomUUID` hay service worker, vì tablet và TV mở qua HTTP.

**Phần nhìn trang TV:** đã làm lại (QD-46), xem [man-hinh.md](man-hinh.md), "Màn hình gọi số".

**Buổi thử:** chủ dự án hẹn **sáng Chủ nhật 03/01/2027**. Chủ dự án bán 10 đơn mẫu, một người pha, một người nhìn TV. Ghi lại số chạm mỗi đơn, chỗ bấm nhầm, chữ đọc được từ xa không, năm số ba chữ số một hàng có dính nhau không, TV có cắt mất mép màn hình không, thời gian đơn lên KDS. Ghi kết quả vào [bằng chứng T-005](bang-chung/T-005.md), rồi mới đổi T-005 thành `xong`.
