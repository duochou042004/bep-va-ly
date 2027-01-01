# Vận hành, bảo mật và rủi ro

## Nguy cơ bảo mật

| Nguy cơ | Cách chặn |
|---|---|
| Dò PIN | PIN chỉ chạy trên thiết bị đã đăng ký, khóa tạm, lưu dạng băm |
| Dò mật khẩu quản trị | Mật khẩu ngẫu nhiên và mã xác thực dùng một lần, khóa tạm, giới hạn số lần gọi, mọi kiểu sai trả cùng một lỗi |
| Cookie quản trị bị chép ra | "Thoát" chỉ xóa cookie trong trình duyệt, bản chép vẫn dùng được tới hết 12 giờ (QD-49). Nghi ngờ thì chạy lại lệnh `owner`: mọi phiên hết hiệu lực ngay |
| Lộ bản sao database | **Chưa chặn:** khóa mã hóa cookie và khóa xác thực nằm cùng database, ai có bản sao là giả được phiên của chủ. Phải xong ở T-022 (QD-49) |
| Giả thông báo tiền vào | Giai đoạn 1 chưa có webhook. Giai đoạn 2 kiểm tra xác thực và chống trùng theo mã giao dịch |
| Sửa giá từ client | Server tính lại, đơn offline lệch giá bị đánh dấu |
| Lộ dữ liệu giữa quán | Bộ lọc + khóa ngoại kép + test CH-1 |
| Xóa lịch sử | Không có API xóa, tài khoản ứng dụng không có quyền `DELETE` |

- **Secret:** gitleaks chạy trước commit, và trong CI cho mọi PR. GitHub cũng chặn push có secret. `.env` nằm ngoài Git.
- **Sao lưu:** bản sao của nhà cung cấp + `pg_dump` hằng ngày lên R2, thử khôi phục mỗi tháng.


## Thử rủi ro kỹ thuật

Code nằm ở `spikes/`, kết luận ghi vào [nhật ký quyết định](quyet-dinh.md).

| Mã | Câu hỏi | Ngưỡng đạt |
|---|---|---|
| S1 | Bán offline rồi đồng bộ có mất hay trùng không? | 200 đơn, ngắt mạng ngẫu nhiên và mất phản hồi: đủ 200, trùng 0, số gọi không đổi. Mỗi đơn chỉ có một đường pha: phiếu dải đen hoặc KDS được POS xác nhận (QD-30) |
| S2 | Phiếu tiếng Việt có dấu đúng không? | Ảnh phiếu 80mm đủ dấu với tên dài. In giấy thật ghi "chưa kiểm chứng" |
| S3 | Trang HTTPS gọi `localhost` được không? | Chrome cấp quyền một lần, còn hiệu lực sau khi mở lại, in được khi mất mạng |
| S4 | Containers có đủ tốt không? Phần tại máy làm ở NM-6, phần trên Cloudflare ở NM-9. Trần 10 USD, **hỏi trước khi tạo tài nguyên** | 10/10 lần khởi động nằm ở châu Á, cách database không quá khoảng 10 ms. Tạo đơn p95 dưới 300 ms từ mạng của quán. WebSocket giữ 4 giờ, tự nối lại dưới 10 giây |

Về S3: từ Chrome 142, trang công khai gọi `localhost` phải được người dùng cho phép, và service worker không xin quyền này được. Vì vậy lệnh in phải gọi từ trang POS. Cài máy bán hàng thì phải in thử một phiếu và bấm **Allow**: khi Chrome đang hỏi, lệnh in treo cho tới lúc có người bấm. Bấm nhầm **Block** thì lệnh in lỗi mãi và Chrome không hỏi lại: mở cài đặt trang web cạnh thanh địa chỉ, đặt lại quyền rồi in thử lại (cách sửa này chưa thử).

Số đo và kết luận của các thử nghiệm ở [nhật ký quyết định](quyet-dinh.md), mục "Số đo NM-6".

## Bảng rủi ro

| Rủi ro | Dấu hiệu | Ứng phó |
|---|---|---|
| Containers chạy xa hoặc không ổn định | S4 trượt ngưỡng | VPS + Cloudflare Tunnel, cùng image |
| Mất hoặc trùng đơn offline | S1 lệch dù chỉ 1 đơn | Dừng T-011, sửa thiết kế trước |
| Chrome siết quyền `localhost` | S3 bị hỏi lại, in hỏng sau cập nhật | Cấp quyền bằng chính sách `LoopbackNetworkAllowedForUrls` trên máy bán hàng (đã thử ở S3) |
| Phiếu mất dấu tiếng Việt | Bản in thử sai | In dạng ảnh |
| Giao diện khó dùng lúc đông | Quá 6 chạm, nhân viên bấm nhầm | Thử tại quán ở T-024, trước khi nhận tiền thật (QD-47) |
| Làm lan man | Tác vụ không có mã yêu cầu | `check-docs.mjs` báo lỗi |
| Agent đánh giá dễ dãi | Lỗi lọt sau khi ĐẠT | Thỉnh thoảng cài lỗi cố ý để thử agent |
| Hết hạn mức gói Pro | Phiên bị dừng giữa chừng | Tác vụ nhỏ, tắt kết nối thừa, commit thường xuyên |
| Quy định thuế đổi | Tin mới từ cơ quan thuế | Mốc là cấu hình, hỏi kế toán trước khi mở quán |

## Chi phí ước tính

Khoảng 14–22 USD/tháng nếu chạy 15 giờ/ngày với container 1 GiB và PostgreSQL một node. Tính từ bảng giá ngày 26/12/2026, chưa gồm thuế, chưa kiểm chứng giá PostgreSQL ở Singapore.

## Phát hành và deploy

Quy tắc phát hành ở [quy-trinh.md](quy-trinh.md). Phần dưới là **thiết kế** (QD-36), chưa dựng và chưa thử. T-022 sẽ dựng, sau khi NM-9 chọn xong nơi chạy.

### Nguyên tắc
- Deploy và quay lui là **cùng một workflow** `deploy.yml`, chạy tay trên một tag: `gh workflow run deploy.yml --ref v1.2.0`. Quay lui là chạy với tag trước.
- Chỉ deploy ngoài giờ bán. Quay lui thì lúc nào cũng được.
- Mỗi tag chỉ build image một lần. Lần sau dùng lại image đã có, không build lại.
- Mỗi lúc chỉ một lần deploy chạy, lần sau phải chờ, không hủy lần đang chạy.

### Các bước

| Bước | Làm gì | Hỏng thì |
|---|---|---|
| 1. Kiểm tra | Ref là tag `v*` và nằm trong lịch sử `main` | Dừng, chưa đổi gì |
| 2. Build | Image API từ `Dockerfile`, trang tĩnh, và gói migration (`dotnet ef migrations bundle`). Image đẩy lên registry theo tag, đã có thì bỏ qua | Dừng, chưa đổi gì |
| 3. Chờ duyệt | GitHub environment `production`: chỉ nhận tag `v*`, chủ dự án bấm duyệt | Dừng, chưa đổi gì |
| 4. Sao lưu | `pg_dump` lên R2, chỉ khi có migration mới | Dừng, chưa đổi gì |
| 5. Migration | Chạy gói migration bằng tài khoản riêng, không phải `bvl_app`. Không có gì mới thì không làm gì | Dừng. Bản cũ vẫn chạy |
| 6. Thay bản | Deploy Worker, trang tĩnh và container | Chạy lại với tag trước |
| 7. Kiểm tra sau deploy | Chờ `/api/health` báo đúng tag mới trên mọi lần gọi, tối đa 10 phút. Rồi thử trang chủ và kết nối SignalR | Workflow đỏ. Chạy lại với tag trước |

Bước 7 cần `/api/health` trả thêm tên phiên bản, T-022 làm. Phải chờ như vậy vì lệnh deploy của Cloudflare báo xong khi mới **bắt đầu** thay container, và trong lúc đó Worker mới có thể gọi container cũ.

### Để quay lui luôn an toàn
Bản mới và bản liền trước phải chạy lẫn được với nhau, vì trang POS có thể mở cả ngày và đơn offline có thể gửi lên sau khi server đã đổi bản:
- **Database:** thêm trước, xóa sau. Cột hay bảng cũ chỉ bị xóa ở bản phát hành sau bản đã ngừng dùng nó.
- **API:** chỉ thêm trường không bắt buộc. Bỏ hay đổi nghĩa một trường thì làm qua hai bản phát hành.
- **Hàng đợi offline trên POS:** bản mới đọc được dữ liệu bản cũ đã lưu, và ngược lại.

Vì vậy quay lui được **một bản**. Xa hơn thì phải xem lại từng migration ở giữa.

Quay lui không bao giờ đảo migration. Database hỏng thật thì khôi phục từ bản sao lưu, việc này làm mất đơn bán sau thời điểm sao lưu nên **phải hỏi chủ dự án**.

### Secret và quyền

| Secret | Nằm ở | Quyền |
|---|---|---|
| Token Cloudflare | Environment `production` | Chỉ Workers, Containers và bucket sao lưu, trong một tài khoản |
| Kết nối database để migration và sao lưu | Environment `production` | Tài khoản migration |
| Kết nối database của ứng dụng | Secret của Worker, không nằm ở GitHub | `bvl_app` |

Claude dùng chung tài khoản GitHub với chủ dự án, nên nút duyệt không phải rào chắn kỹ thuật với Claude. Quy tắc: chỉ chủ dự án bấm duyệt.

### Nơi chạy
- **Cloudflare Containers:** image đẩy lên registry của Cloudflare, vì không lấy thẳng được từ GHCR. Không xóa image của 5 tag gần nhất.
- **VPS, nếu S4 trượt:** chỉ bước 6 đổi, thành lấy image theo tag rồi `docker compose up -d` qua SSH. Các bước khác giữ nguyên.

### Phải thử khi dựng (T-022)
- Gói migration của tag cũ chạy trên database mới hơn thì không đổi gì.
- Bản mới cố tình hỏng: bước 7 đỏ, quay lui xong trong 10 phút, đơn đã bán còn đủ.
- Hỏng giữa migration: bản cũ vẫn bán được.
