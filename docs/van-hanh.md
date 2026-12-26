# Vận hành, bảo mật và rủi ro

## Nguy cơ bảo mật

| Nguy cơ | Cách chặn |
|---|---|
| Dò PIN | PIN chỉ chạy trên thiết bị đã đăng ký, khóa tạm, lưu dạng băm |
| Giả thông báo tiền vào | Giai đoạn 1 chưa có webhook. Giai đoạn 2 kiểm tra xác thực và chống trùng theo mã giao dịch |
| Sửa giá từ client | Server tính lại, đơn offline lệch giá bị đánh dấu |
| Lộ dữ liệu giữa quán | Bộ lọc + khóa ngoại kép + test CH-1 |
| Xóa lịch sử | Không có API xóa, tài khoản ứng dụng không có quyền `DELETE` |

- **Secret:** gitleaks chạy trước commit, và trong CI từ NM-5. GitHub cũng chặn push có secret. `.env` nằm ngoài Git.
- **Sao lưu:** bản sao của nhà cung cấp + `pg_dump` hằng ngày lên R2, thử khôi phục mỗi tháng.


## Thử rủi ro kỹ thuật

Code nằm ở `spikes/`, kết luận ghi vào [nhật ký quyết định](quyet-dinh.md).

| Mã | Câu hỏi | Ngưỡng đạt |
|---|---|---|
| S1 | Bán offline rồi đồng bộ có mất hay trùng không? | 200 đơn, ngắt mạng ngẫu nhiên và mất phản hồi: đủ 200, trùng 0, số gọi không đổi. Mỗi đơn chỉ có một đường pha: phiếu dải đen hoặc KDS được POS xác nhận (QD-30) |
| S2 | Phiếu tiếng Việt có dấu đúng không? | Ảnh phiếu 80mm đủ dấu với tên dài. In giấy thật ghi "chưa kiểm chứng" |
| S3 | Trang HTTPS gọi `localhost` được không? | Chrome cấp quyền một lần, còn hiệu lực sau khi mở lại, in được khi mất mạng |
| S4 | Containers có đủ tốt không? Trần 10 USD, **hỏi trước khi tạo tài nguyên** | 10/10 lần khởi động nằm ở châu Á. Tạo đơn p95 dưới 300 ms từ mạng của quán. WebSocket giữ 4 giờ, tự nối lại dưới 10 giây |

Về S3: từ Chrome 142, trang công khai gọi `localhost` phải được người dùng cho phép, và service worker không xin quyền này được. Vì vậy lệnh in phải gọi từ trang POS.

## Bảng rủi ro

| Rủi ro | Dấu hiệu | Ứng phó |
|---|---|---|
| Containers chạy xa hoặc không ổn định | S4 trượt ngưỡng | VPS + Cloudflare Tunnel, cùng image |
| Mất hoặc trùng đơn offline | S1 lệch dù chỉ 1 đơn | Dừng T-011, sửa thiết kế trước |
| Chrome siết quyền `localhost` | S3 bị hỏi lại, in hỏng sau cập nhật | Cấp quyền bằng chính sách trình duyệt trên máy bán hàng |
| Phiếu mất dấu tiếng Việt | Bản in thử sai | In dạng ảnh |
| Giao diện khó dùng lúc đông | Quá 6 chạm, nhân viên bấm nhầm | Thử tại quán ngay sau T-005 |
| Làm lan man | Tác vụ không có mã yêu cầu | `check-docs.mjs` báo lỗi |
| Agent đánh giá dễ dãi | Lỗi lọt sau khi ĐẠT | Thỉnh thoảng cài lỗi cố ý để thử agent |
| Hết hạn mức gói Pro | Phiên bị dừng giữa chừng | Tác vụ nhỏ, tắt kết nối thừa, commit thường xuyên |
| Quy định thuế đổi | Tin mới từ cơ quan thuế | Mốc là cấu hình, hỏi kế toán trước khi mở quán |

## Chi phí ước tính

Khoảng 14–22 USD/tháng nếu chạy 15 giờ/ngày với container 1 GiB và PostgreSQL một node. Tính từ bảng giá ngày 26/12/2026, chưa gồm thuế, chưa kiểm chứng giá PostgreSQL ở Singapore.

## Phát hành và deploy

Quy tắc phát hành ở [quy-trinh.md](quy-trinh.md). Pipeline deploy chưa có, thiết kế ở NM-5. Migration theo kiểu thêm trước, xóa sau, để bản cũ vẫn chạy được khi quay lui.
