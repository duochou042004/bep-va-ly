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
- **Phần máy đã làm.** Còn buổi thử. Phần tải đơn, giờ server và nối hub dùng chung cho `/kds` và `/display` nằm ở `apps/web/src/activeOrders.ts`.
- **Cách chạy ở quán:** `README.md`, mục "Dùng thử tại quán".
- Tới khi có HTTPS, `/kds` và `/display` không được dùng `crypto.randomUUID` hay service worker, vì tablet và TV mở qua HTTP.

**Làm lại phần nhìn trang TV, trước buổi thử:** ngày 30/12/2026 chủ dự án xem ảnh và **không duyệt**: chỉ có hai cột chữ, trông sơ sài, khách và nhân viên sẽ nghĩ quán làm tạm.
- Làm như T-023: vẽ hai, ba hướng khác nhau, gửi ảnh cho chủ dự án chọn, rồi mới sửa code.
- Claude gợi ý, chủ dự án chưa chọn: dùng hình ly của từng đơn (`Drawing.tsx`, API đã trả sẵn tên món) đứng trên kệ cạnh số gọi, cột "Mời lấy" rộng hơn, đơn vừa xong nổi nhất, lúc vắng khách màn hình vẫn đầy đặn.
- Giữ nguyên: số từ 160px, đọc được từ xa, cảnh báo mất kết nối (GS-2), test trong `display.spec.ts`. Chỉ sửa phần nhìn.

**Buổi thử:** chủ dự án hẹn **sáng Chủ nhật 03/01/2027**. Chủ dự án bán 10 đơn mẫu, một người pha, một người nhìn TV. Ghi lại số chạm mỗi đơn, chỗ bấm nhầm, chữ đọc được từ xa không, thời gian đơn lên KDS. Ghi kết quả vào [bằng chứng T-005](bang-chung/T-005.md), rồi mới đổi T-005 thành `xong`.
