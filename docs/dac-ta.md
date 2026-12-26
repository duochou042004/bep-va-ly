# Đặc tả giai đoạn 1

> Bảng yêu cầu là tiêu chí chung. Mục "Trường hợp khó" là tiêu chí chi tiết, cũng bắt buộc như bảng.
> Cột "Nguồn" là số mục trong brief §4, mục khác của brief, hoặc mã quyết định.

## Yêu cầu

**Quy tắc truy vết:** mỗi tác vụ `T-xxx` phải ghi mã yêu cầu hoặc mã quyết định (`QD-xx`) trong [nhật ký quyết định](quyet-dinh.md). Không có mã thì không làm. `scripts/check-docs.mjs` kiểm tra điều này.

| Mã | Yêu cầu | Tiêu chí nghiệm thu | Nguồn |
|---|---|---|---|
| BH-1 | Chọn món, size, tùy chọn | Nhóm bắt buộc chưa chọn thì không thu tiền được. Không vượt số chọn tối đa | 1 |
| BH-2 | Tính giá | Server tính lại. Giá lệch thì trả lỗi `PRICE_CHANGED`, không lưu đơn. Ngoại lệ khi đã nhận tiền: BH-8d, OF-3 | 1 |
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
| TK-2 | Đăng nhập PIN, hai vai trò | Sai 5 lần khóa 5 phút. Nhân viên không vào được báo cáo và trang quản lý menu | 9 |
| TK-3 | Đăng nhập quản trị | Mật khẩu + mã xác thực | 9 |
| TK-4 | Nhật ký | Hủy, hoàn, giảm giá, sửa giá, mở két đều có người, giờ, thiết bị | §5.5 |
| OF-1 | Mất mạng vẫn bán tiền mặt | Ngắt mạng, tải lại trang, bán 20 đơn được | 10 |
| OF-2 | Đồng bộ lại | 20 đơn lên đủ, không trùng, không đổi số. Đơn đã in phiếu offline vào thẳng "Hoàn tất", không hiện trên KDS | 10 |
| OF-3 | Đơn offline lệch giá | Giữ giá đã thu và đánh dấu | §7.8 |
| OF-4 | Chặn khi mất mạng | VietQR bị khóa, có giải thích | 10 |
| CH-1 | Tách dữ liệu quán | Tài khoản tenant A đọc hay ghi của B đều nhận 404 | §7.9 |
| CH-2 | Sao lưu hằng ngày | Khôi phục vào database trống, tổng doanh thu khớp | §6 |

## Trường hợp khó

Mã dạng `HT-1a` là tiêu chí con của `HT-1`. Tác vụ nhắc tới `HT-1` phải đạt các tiêu chí con thuộc phần nó làm. Tác vụ cuối cùng nhắc tới `HT-1` trong backlog phải đạt trọn mọi tiêu chí con.

### Hủy và hoàn tiền sau khi đã thu

| Mã | Khi | Thì |
|---|---|---|
| HT-1a | Hủy đơn "Đang làm" hoặc "Sẵn sàng", có lý do | Đơn thành "Đã hủy", tiền thành "Đã hoàn", số tiền hoàn bằng đúng số đã thu. Đơn biến khỏi KDS và màn hình gọi số trong 2 giây |
| HT-1b | Lý do trống hoặc chỉ có khoảng trắng | Server từ chối, đơn và tiền giữ nguyên |
| HT-1c | Lỗi giữa chừng khi đang hủy | Không có đơn "Đã hủy" mà tiền còn "Đã trả", và ngược lại |
| HT-1d | Đơn thu tiền mặt | Hoàn bằng tiền mặt |
| HT-1e | Đơn thu VietQR | Nhân viên chọn hoàn tiền mặt hoặc chuyển khoản. Chỉ hoàn tiền mặt mới trừ vào số phải có trong két |
| HT-1f | Chưa mở ca | Không hủy, không hoàn được, báo phải mở ca trước |
| HT-1g | Mất mạng, hoặc đơn chưa đồng bộ | Khóa nút hủy và hoàn, giải thích phải chờ có mạng. Trả tiền cho khách trước thì ghi lại số đơn, có mạng rồi bấm hoàn |
| HT-2a | Hoàn đơn "Hoàn tất", có lý do | Đơn vẫn "Hoàn tất", tiền thành "Đã hoàn". Lý do trống thì từ chối như HT-1b |
| HT-2b | Hai máy bấm hoàn cùng một đơn cùng lúc | Chỉ có một khoản hoàn. Máy thứ hai nhận lại khoản hoàn đã có, không báo lỗi |
| HT-2c | Hoàn đơn của ca trước hoặc ngày trước | Khoản hoàn tính vào ca và ngày kinh doanh lúc hoàn. Số của ca đã đóng không đổi |

### Hết món giữa chừng

| Mã | Khi | Thì |
|---|---|---|
| BH-8a | Món trong giỏ bị báo tạm hết | Trong 2 giây dòng đó được đánh dấu và nút thu tiền bị khóa, có nêu tên món. Các dòng khác giữ nguyên |
| BH-8b | Bỏ món đã hết, hoặc món được bán lại | Thu tiền được ngay |
| BH-8c | Món hết đúng lúc bấm thu tiền mặt, POS chưa kịp biết | Server trả `ITEM_SOLD_OUT` kèm món, không lưu đơn hay khoản tiền. POS giữ nguyên giỏ, đánh dấu món, không in phiếu |
| BH-8d | Món hết hoặc đổi giá sau khi khách đã chuyển khoản | POS nhờ server kiểm tra giỏ trước khi hiện mã QR. Từ lúc đó server vẫn nhận đơn khi nhân viên xác nhận, giữ số tiền đã thu và đánh dấu để xem lại |
| BH-8e | Món hết khi đơn đã trả tiền và đang pha | Đơn không tự đổi. Nhân viên hủy và hoàn cả đơn (HT-1), rồi tạo đơn mới nếu khách muốn |
| BH-8f | Đơn bán lúc mất mạng có món đã tạm hết | Server vẫn nhận và đánh dấu để xem lại |
| MN-2a | Nhân viên báo tạm hết hoặc bán lại trên POS | Được phép. Nhân viên không ẩn món và không sửa giá được |

### Đóng ca lệch tiền

Số phải có = tiền đầu ca + thu tiền mặt − hoàn tiền mặt + nộp két − rút két. Chênh lệch = số đếm − số phải có.

| Mã | Khi | Thì |
|---|---|---|
| CA-2a | Đầu ca 500.000, thu tiền mặt 1.250.000, thu VietQR 300.000, hoàn tiền mặt 61.000, rút 200.000, đếm được 1.480.000 | Số phải có 1.489.000, chênh lệch −9.000 |
| CA-2b | Chênh lệch khác 0, thừa hay thiếu, và ghi chú trống | Không đóng được. Có ghi chú thì đóng được, dù lệch bao nhiêu |
| CA-2c | Chênh lệch bằng 0 | Đóng được, không đòi ghi chú |
| CA-2d | Số đếm bỏ trống hoặc âm | Từ chối. Số 0 là hợp lệ |
| CA-2e | Có khoản thu, hoàn, nộp hoặc rút phát sinh sau khi màn hình đóng ca đã hiện số phải có | Server trả `SHIFT_CHANGED`, POS hiện số mới để kiểm lại, ca chưa đóng |
| CA-2f | Ca đã đóng | Không sửa, không mở lại được. Số phải có, số đếm, chênh lệch, ghi chú, người đóng và giờ đóng được giữ nguyên |
| CA-2g | Còn đơn "Đang làm" hoặc "Sẵn sàng" | Vẫn đóng được, vì tiền đã thu. KDS chạy tiếp |
| CA-3a | Máy POS còn đơn chưa đồng bộ, hoặc đang mất mạng | Không đóng được ca từ máy đó, hiện số đơn còn lại |
| CA-3b | Đơn offline tới server sau khi ca của nó đã đóng từ máy khác | Server vẫn nhận, gắn vào ca lúc bán và đánh dấu để xem lại. Số đã chốt của ca không đổi |

### Mất mạng lúc đang bán

| Mã | Khi | Thì |
|---|---|---|
| OF-1a | Mất mạng khi giỏ đang có món | Giỏ và số gọi giữ nguyên. Vẫn thu được tiền mặt, không phải bấm lại món |
| OF-1b | Tải lại trang khi mất mạng | Menu, giỏ, số gọi kế tiếp, ca đang mở, người đang đăng nhập và đơn chờ đồng bộ còn nguyên |
| OF-1c | Chưa mở ca mà mất mạng | Không bán được, có giải thích |
| OF-1d | Đã bấm thu tiền, quá 3 giây không có phản hồi | Đơn được coi là bán offline: in phiếu, vào hàng đợi, giữ nguyên mã đơn và số gọi. Nhân viên bán đơn kế tiếp được ngay |
| OF-1e | Server báo lỗi rõ ràng (giá đổi, món hết) | Không coi là mất mạng, không vào hàng đợi, không in phiếu |
| OF-2a | Có mạng lại | Tự gửi, không cần bấm. Đơn giữ giờ bán, ca và ngày kinh doanh lúc bán |
| OF-2b | Server đã nhận đơn nhưng POS mất phản hồi và đã in phiếu | POS gửi lại kèm dấu "đã in phiếu". Vẫn chỉ có một đơn, một khoản tiền. Đơn còn "Đang làm" thì thành "Hoàn tất" và rời KDS, trạng thái khác thì giữ nguyên. Cách tránh pha hai lần trước lúc gửi lại thiết kế ở NM-3 |
| OF-2c | Một đơn trong hàng đợi bị server báo lỗi | Các đơn sau vẫn được gửi. Đơn lỗi ở lại hàng đợi và hiện trên POS, không tự biến mất |
| OF-2d | Mất mạng lại giữa lúc đang đồng bộ | Đơn đã lên không gửi thành đơn thứ hai, đơn chưa lên còn nguyên |
| OF-4a | Mất mạng khi mã QR đang hiện, chưa bấm xác nhận | Khóa nút xác nhận, giữ giỏ và số gọi. Khách chưa chuyển thì đổi sang tiền mặt. Khách đã chuyển thì chờ có mạng rồi xác nhận |
| OF-4b | Đã bấm xác nhận VietQR rồi mới mất phản hồi | Xử lý như OF-1d, vì tiền đã nhận |
| OF-4c | Đang mất mạng | Chỉ bán tiền mặt được. VietQR, hủy, hoàn, mở ca, đóng ca, nộp/rút két, báo tạm hết và đổi người đăng nhập đều khóa, có giải thích |

### Gửi trùng một đơn

| Mã | Khi | Thì |
|---|---|---|
| BH-7a | Chạm đúp nút thu tiền hoặc nút xác nhận | Một đơn, một khoản tiền, một phiếu. Chạm thứ hai không thêm món vào đơn kế tiếp |
| BH-7b | Gửi lại cùng mã, cùng nội dung, kể cả sau khi đơn đã xong hoặc đã hủy | Server trả đơn đang có với trạng thái hiện tại, không tạo và không đổi gì. Ngoại lệ duy nhất là OF-2b |
| BH-7c | Cùng mã nhưng khác món, số lượng, số tiền hoặc cách trả | Server trả `ORDER_CONFLICT`, đơn cũ giữ nguyên |
| BH-7d | Hai đơn khác mã nhưng giống hệt món | Là hai đơn thật, nhận cả hai |
| BH-7e | Hai đơn khác mã nhưng trùng số gọi trong cùng ngày | Không đơn nào bị ghi đè. Đơn online: server trả `CALL_NUMBER_TAKEN`, POS cấp số mới trước khi in phiếu. Đơn VietQR: kiểm số cùng lúc kiểm giỏ (BH-8d), trước khi hiện mã QR, vì nội dung chuyển khoản có số này. Đơn offline đã thu tiền: server vẫn nhận, giữ số đã in trên phiếu và đánh dấu để xem lại |

## Điểm brief chưa nói rõ

Không điểm nào chặn việc làm tiếp. Cột giữa là cách đang dùng, chủ dự án đổi lúc nào cũng được.

| Điểm | Đang dùng | Hỏi chủ dự án |
|---|---|---|
| Ai được báo món tạm hết | Cả nhân viên, ngay trên POS (QD-27) | Có muốn chỉ chủ được báo không? |
| Topping hết | Giai đoạn 1 chỉ báo hết theo món | Topping có hay hết giữa ngày không? |
| Hoàn đơn của ngày trước | Server cho phép. POS chỉ liệt kê đơn trong ngày kinh doanh hiện tại | Khách có hay quay lại đòi hoàn sau một ngày không? |
| Hoàn tiền đơn VietQR | Nhân viên chọn tiền mặt hoặc chuyển khoản (QD-25) | Nhân viên có quyền chuyển khoản từ tài khoản quán không? |
| Quá 99 đơn một ngày | Sau `A99` là `A100`, không quay lại `A01` | – |

## Thuật ngữ

**Dùng thống nhất trong code và tài liệu:** đơn = `order`, dòng đơn = `order_item`, món = `product`, size = `variant`, nhóm tùy chọn = `modifier_group`, tùy chọn = `modifier`, ca = `shift`, số gọi = `call_number`, hoàn tiền = `refund`, tạm hết = `sold_out`, ngày kinh doanh = `business_date`, thiết bị = `device`.

## Giả định đang dùng

Chủ dự án đã duyệt ngày 26/12/2026. Đều là cấu hình trừ hai mục cuối:
- Giờ chốt ngày 04:00.
- Tự hoàn tất sau 10 phút. KDS báo vàng ở 5 phút, đỏ ở 10 phút.
- PIN 6 số.
- Tiền hoàn tính vào ngày và ca lúc hoàn, để báo cáo ngày cũ không đổi.
- Doanh thu so với mốc 1 tỷ là số sau giảm giá và sau hoàn. Cần kế toán xác nhận.

