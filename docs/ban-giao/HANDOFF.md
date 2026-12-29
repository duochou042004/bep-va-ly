# Bản bàn giao

## Mục tiêu hiện tại
Làm lát cắt mỏng T-001 đến T-005 rồi đem ra quán dùng thử. T-001 đến T-003 đã xong, tiếp theo là T-004.

## Trạng thái tác vụ
NM-1 đến NM-8, T-001 đến T-003 xong. NM-9 `chặn` cho tới khi chủ dự án đồng ý trả gói 5 USD/tháng. Danh sách ở [backlog](../backlog.md), chi tiết T-004 và T-005 ở [tac-vu.md](../tac-vu.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `d28f9a7`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
- QD-43: ảnh chụp giao diện không vào Git.
- Chủ dự án xem ảnh T-003 ngày 29/12/2026 và thấy **phần nhìn còn thô, chưa duyệt**, coi là bản nháp để chạy thử. Chưa giao tác vụ làm lại phần nhìn. Ghi ở [man-hinh.md](../man-hinh.md), mục "Phần nhìn".

## Kết quả kiểm tra
- T-003: agent `danh-gia` ĐẠT vòng 2, xem [bằng chứng](../bang-chung/T-003.md).
- `pnpm check` mã thoát 0 tại máy và trên CI.

## Rủi ro và điều chưa kiểm chứng
- **`0001_schema.sql` và `Schema.cs` đã chạy trên database dev, không sửa nữa.** Đổi bảng hay quyền thì thêm migration mới.
- **Bán hàng chỉ chạy ở `Development`** cho tới T-006, vì người bán đang là Lan cố định (QD-42). Nơi khác `POST /api/orders` trả `SESSION_REQUIRED`.
- **`content_hash` theo đúng tên và thứ tự trường của `CartItem`, `CartModifier`, `PaymentRequest`.** Đổi là đơn cũ gửi lại thành `ORDER_CONFLICT`. `ContentHashFollowsContract` canh việc này.
- **Đổi API thì `apps/web/openapi.json` phải đổi theo.** Test tự ghi lại file rồi báo hỏng, commit file mới và chạy lại. Xem [kien-truc.md](../kien-truc.md), "Client API của trang web".
- **Đơn "chưa rõ" gửi lại mà bị từ chối** thì màn hình chưa nhắc số tiền đã cầm của khách. Sửa kèm ở T-004.
- Sau khi thu tiền, ô món bỏ qua lần chạm trong 0,5 giây để chặn chạm đúp. Test bán hai đơn liền nhau phải chờ.
- Đẩy commit lớn hơn 1 MB lên GitHub từ máy này từng bị đứt. Chạy được với `git -c http.postBuffer=20000000 push`.
- Test API chạy theo thứ tự đổi theo thư mục build, nên test không được dựa vào dữ liệu test khác để lại.
- **T-006 phải tự đặt `Secure`** cho cookie thiết bị và có test ở môi trường khác `Development`, xem bằng chứng T-001.
- **Skill `find-skills`** chủ dự án nhờ cài chưa cài được: công cụ `skills` chặn vì trang skills.sh báo Snyk xếp mức nghiêm trọng (critical). Không dùng `--bypass-audit` khi chủ dự án chưa đồng ý.
- **Hook ngưỡng context** đã nhắc đúng ở 251K. Chưa thấy nó chặn kết thúc lượt ở 300K thật. Hai điểm nhỏ còn lại ở bằng chứng NM-8.
- Chưa thử: in giấy thật, Chrome trên Windows, mạng của quán, mọi thứ trên Cloudflare thật, macOS, màn hình cảm ứng thật, build image từ `Dockerfile` sau T-001 đến T-003.
- **Không đi theo Git:** `.env` (tạo lại từ `.env.example`), ảnh chụp giao diện (QD-43), đăng nhập `gh` và `glab`, database dev (`pnpm dev` tự tạo bảng và nạp dữ liệu mẫu).
- **CI:** `main` và `develop` bắt buộc check `check` và `gitleaks`. PR sửa `ci.yml` hoặc lệnh `check:*` có thể tự làm check xanh, phải xem kỹ.
- Mục "Chưa kiểm chứng" trong [bằng chứng NM-5](../bang-chung/NM-5.md) và [NM-4](../bang-chung/NM-4.md), và bảng rủi ro trong [van-hanh.md](../van-hanh.md).
- Mục "Điểm brief chưa nói rõ" trong [đặc tả](../dac-ta.md): chủ dự án chưa trả lời riêng từng điểm. Đang dùng cách ghi trong bảng.
- Mọi clone trên một máy dùng chung database dev `bvl` và `bvl_e2e`. Test API thì tạo database riêng mỗi lượt.
- Hub `/hubs/store` chưa có đăng nhập, chỉ gửi tin thử cho chính kết nối vừa vào. T-004 thay.
- Script `dev` của `apps/web` dùng `--ignore-lock` để Astro không tự chạy nền, đừng bỏ.
- Dừng `pnpm dev` bằng đúng mã tiến trình đã khởi động, không tìm bằng `pgrep -f`, vì có thể trúng ứng dụng Claude.
- Bản sao GitLab đang để riêng tư, chủ dự án chưa nói muốn công khai hay không.

## Bước tiếp theo
Làm T-004 trên nhánh `task/t-004-kds` theo [tac-vu.md](../tac-vu.md). Dùng lại `RequireDevice`, `Shop.OpenAsync` trong test, client sinh sẵn ở `apps/web/src/api`, và biến màu, chữ trong `global.css`. Cách trang `/pos` phân biệt lỗi rõ ràng với mất phản hồi nằm ở `apps/web/src/pos/store.ts`.
