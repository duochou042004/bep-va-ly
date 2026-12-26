# Đặc tả giai đoạn 1

> Bản nền từ thiết kế đã duyệt. NM-2 bổ sung trường hợp khó và tiêu chí chi tiết.
> Cột "Nguồn" là số mục trong brief §4, mục khác của brief, hoặc mã quyết định.

## Yêu cầu

**Quy tắc truy vết:** mỗi tác vụ `T-xxx` phải ghi mã yêu cầu hoặc mã quyết định (`QD-xx`) trong [nhật ký quyết định](quyet-dinh.md). Không có mã thì không làm. `scripts/check-docs.mjs` kiểm tra điều này.

| Mã | Yêu cầu | Tiêu chí nghiệm thu | Nguồn |
|---|---|---|---|
| BH-1 | Chọn món, size, tùy chọn | Nhóm bắt buộc chưa chọn thì không thu tiền được. Không vượt số chọn tối đa | 1 |
| BH-2 | Tính giá | Server tính lại. Giá lệch thì trả lỗi `PRICE_CHANGED`, không lưu đơn | 1 |
| BH-3 | Ghi chú theo món | Hiện nguyên văn trên KDS và phiếu | 1 |
| BH-4 | Giảm giá tay cả đơn | Lưu người bấm và số tiền. Tổng không âm | 1 |
| BH-5 | Thu tiền mặt | Nhập tiền khách đưa, hiện tiền thối | 1 |
| BH-6 | VietQR, nhân viên tự xác nhận | Đơn chỉ vào KDS sau khi bấm xác nhận. Lưu người xác nhận. Mã QR có sẵn số tiền của đơn | 1 |
| BH-7 | Không tạo đơn trùng | Gửi cùng đơn 10 lần đồng thời chỉ có 1 đơn, 1 khoản tiền | §6 |
| BH-8 | Món hết giữa chừng | Báo tạm hết khi đang trong giỏ thì đánh dấu và chặn thu tiền | 5 |
| HT-1 | Hủy đơn đã trả tiền | Thiếu lý do thì từ chối. Nhân viên làm được. Luôn hoàn cả đơn. Hủy và hoàn trong cùng một transaction | 2 |
| HT-2 | Hoàn sau khi hoàn tất | Đơn giữ "Hoàn tất", tiền thành "Đã hoàn". Bấm hai lần chỉ hoàn một lần | 2 |
| HT-3 | Không xóa hay sửa đơn đã trả | API không có đường xóa. Tài khoản database của ứng dụng không có quyền `DELETE` trên bảng bán hàng | §5.2 |
| KD-1 | Danh sách đơn theo thời gian | Đơn mới hiện trong 2 giây trên mạng nội bộ | 3 |
| KD-2 | Làm nổi đơn chờ lâu | Hai ngưỡng cấu hình được | 3 |
| KD-3 | Xong từng món hoặc cả đơn | Món cuối xong thì đơn "Sẵn sàng". Bấm nhầm hoàn tác được | 3 |
| GS-1 | Hai cột "Đang làm", "Mời lấy" | Khớp KDS trong 2 giây. Tự hoàn tất sau số phút cấu hình | 4 |
| GS-2 | Mất kết nối | Hiện cảnh báo, không để số cũ trông như số mới | 4 |
| MN-1 | Quản lý danh mục, món, size, nhóm tùy chọn | Sửa giá không đổi đơn cũ. Ghi nhật ký sửa giá | 5 |
| MN-2 | Đang bán / Tạm hết / Ẩn | Có hiệu lực trên POS trong 2 giây | 5 |
| CA-1 | Mở ca | Mỗi quán một ca đang mở. Chưa mở ca thì chưa bán | 6 |
| CA-2 | Đóng ca lệch tiền | Hiện số phải có, số đếm và chênh lệch. Lệch thì bắt buộc ghi chú | 6 |
| CA-4 | Nộp/rút tiền két trong ca | Bắt buộc số tiền và lý do. Số phải có khi đóng ca đã tính khoản này | QD-18 |
| CA-3 | Đóng ca khi còn đơn chưa đồng bộ | Chặn, báo số đơn còn lại | 6, 10 |
| BC-1 | Doanh thu ngày, tuần, tháng, ca | Trừ phần hoàn. Lọc theo kênh và cách trả tiền | 7, §5.4 |
| BC-2 | Món bán chạy, số đơn theo giờ | Khớp truy vấn đối chứng trên dữ liệu mẫu | 7 |
| BC-3 | Mốc doanh thu năm | Báo ở 70% và 90%. Mốc và mức là cấu hình | 7 |
| IN-1 | In phiếu pha chế | Đủ dấu tiếng Việt. Máy in lỗi không làm mất đơn | 8 |
| IN-2 | In hóa đơn tạm | Ghi rõ không phải hóa đơn thuế | 8 |
| IN-3 | Mở két | Mỗi lần mở có nhật ký | §5.5 |
| TK-1 | Đăng ký thiết bị | PIN đúng trên thiết bị lạ vẫn bị từ chối | 9 |
| TK-2 | Đăng nhập PIN, hai vai trò | Sai 5 lần khóa 5 phút. Nhân viên không vào được báo cáo và menu | 9 |
| TK-3 | Đăng nhập quản trị | Mật khẩu + mã xác thực | 9 |
| TK-4 | Nhật ký | Hủy, hoàn, giảm giá, sửa giá, mở két đều có người, giờ, thiết bị | §5.5 |
| OF-1 | Mất mạng vẫn bán tiền mặt | Ngắt mạng, tải lại trang, bán 20 đơn được | 10 |
| OF-2 | Đồng bộ lại | 20 đơn lên đủ, không trùng, không đổi số. Đơn đã in phiếu offline vào thẳng "Hoàn tất", không hiện trên KDS | 10 |
| OF-3 | Đơn offline lệch giá | Giữ giá đã thu và đánh dấu | §7.8 |
| OF-4 | Chặn khi mất mạng | VietQR bị khóa, có giải thích | 10 |
| CH-1 | Tách dữ liệu quán | Tài khoản tenant A đọc hay ghi của B đều nhận 404 | §7.9 |
| CH-2 | Sao lưu hằng ngày | Khôi phục vào database trống, tổng doanh thu khớp | §6 |

## Thuật ngữ

**Dùng thống nhất trong code và tài liệu:** đơn = `order`, dòng đơn = `order_item`, món = `product`, size = `variant`, nhóm tùy chọn = `modifier_group`, tùy chọn = `modifier`, ca = `shift`, số gọi = `call_number`, hoàn tiền = `refund`, tạm hết = `sold_out`, ngày kinh doanh = `business_date`, thiết bị = `device`.

## Giả định đang dùng

Chủ dự án đã duyệt ngày 26/12/2026. Đều là cấu hình trừ hai mục cuối:
- Giờ chốt ngày 04:00.
- Tự hoàn tất sau 10 phút. KDS báo vàng ở 5 phút, đỏ ở 10 phút.
- PIN 6 số.
- Tiền hoàn tính vào ngày và ca lúc hoàn, để báo cáo ngày cũ không đổi.
- Doanh thu so với mốc 1 tỷ là số sau giảm giá và sau hoàn. Cần kế toán xác nhận.

