# Bản bàn giao

## Mục tiêu hiện tại
Làm lát cắt mỏng T-001 đến T-005 rồi đem ra quán dùng thử. T-001 và T-002 đã xong, tiếp theo là T-003.

## Trạng thái tác vụ
NM-1 đến NM-8, T-001 và T-002 xong. NM-9 `chặn` cho tới khi chủ dự án đồng ý trả gói 5 USD/tháng. Danh sách ở [backlog](../backlog.md), chi tiết T-003 đến T-005 ở [tac-vu.md](../tac-vu.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `ea0b7f6`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
Không có mã quyết định mới. T-002 bổ sung chi tiết cho thiết kế: trước khi trả lỗi thì tìm lại đơn theo `id` ([kien-truc.md](../kien-truc.md), "Server nhận đơn"), và dạng trả về của đơn cùng `items` trong mã lỗi ([du-lieu-api.md](../du-lieu-api.md)).

## Kết quả kiểm tra
- T-001: agent `danh-gia` ĐẠT vòng 2, xem [bằng chứng](../bang-chung/T-001.md).
- T-002: agent `danh-gia` ĐẠT vòng 2, xem [bằng chứng](../bang-chung/T-002.md).
- `pnpm check` mã thoát 0 tại máy và trên CI.

## Rủi ro và điều chưa kiểm chứng
- **`0001_schema.sql` và `Schema.cs` đã chạy trên database dev, không sửa nữa.** Đổi bảng hay quyền thì thêm migration mới.
- **Bán hàng chỉ chạy ở `Development`** cho tới T-006, vì người bán đang là Lan cố định (QD-42). Nơi khác `POST /api/orders` trả `SESSION_REQUIRED`.
- **`content_hash` theo đúng tên và thứ tự trường của `CartItem`, `CartModifier`, `PaymentRequest`.** Đổi là đơn cũ gửi lại thành `ORDER_CONFLICT`. `ContentHashFollowsContract` canh việc này.
- Test API chạy theo thứ tự đổi theo thư mục build, nên test không được dựa vào dữ liệu test khác để lại.
- **T-006 phải tự đặt `Secure`** cho cookie thiết bị và có test ở môi trường khác `Development`, xem bằng chứng T-001.
- **Skill `find-skills`** chủ dự án nhờ cài chưa cài được: công cụ `skills` chặn vì trang skills.sh báo Snyk xếp mức nghiêm trọng (critical). Không dùng `--bypass-audit` khi chủ dự án chưa đồng ý.
- **Hook ngưỡng context** đã nhắc đúng ở 251K. Chưa thấy nó chặn kết thúc lượt ở 300K thật. Hai điểm nhỏ còn lại ở bằng chứng NM-8.
- Chưa thử: in giấy thật, Chrome trên Windows, mạng của quán, mọi thứ trên Cloudflare thật, macOS, build image từ `Dockerfile` sau T-001 và T-002.
- **Không đi theo Git:** `.env` (tạo lại từ `.env.example`), đăng nhập `gh` và `glab`, database dev (`pnpm dev` tự tạo bảng và nạp dữ liệu mẫu).
- **CI:** `main` và `develop` bắt buộc check `check` và `gitleaks`. PR sửa `ci.yml` hoặc lệnh `check:*` có thể tự làm check xanh, phải xem kỹ.
- Mục "Chưa kiểm chứng" trong [bằng chứng NM-5](../bang-chung/NM-5.md) và [NM-4](../bang-chung/NM-4.md), và bảng rủi ro trong [van-hanh.md](../van-hanh.md).
- Mục "Điểm brief chưa nói rõ" trong [đặc tả](../dac-ta.md): chủ dự án chưa trả lời riêng từng điểm. Đang dùng cách ghi trong bảng.
- Mọi clone trên một máy dùng chung database dev `bvl` và `bvl_e2e`. Test API thì tạo database riêng mỗi lượt.
- Hub `/hubs/store` chưa có đăng nhập, chỉ gửi tin thử cho chính kết nối vừa vào. T-004 thay.
- Script `dev` của `apps/web` dùng `--ignore-lock` để Astro không tự chạy nền, đừng bỏ.
- Dừng `pnpm dev` bằng đúng mã tiến trình đã khởi động, không tìm bằng `pgrep -f`, vì có thể trúng ứng dụng Claude.
- Bản sao GitLab đang để riêng tư, chủ dự án chưa nói muốn công khai hay không.

## Bước tiếp theo
Làm T-003 trên nhánh `task/t-003-pos` theo [tac-vu.md](../tac-vu.md): `GET /api/pos/state` và trang `/pos` bán được đơn 5 chạm. Trước khi viết màn hình đầu tiên thì làm mục "Làm phần nhìn cho giao diện thật" trong [man-hinh.md](../man-hinh.md). Dùng lại `RequireDevice`, `CurrentDevice`, `Store.BusinessDateAt` và cách tạo quán riêng cho mỗi test (`OpenShopAsync` trong `OrderTests.cs`). Hàm đọc menu trong `Catalog/Menu.cs` đang là `private`, cần mở ra để dùng cho `pos/state`. Xong thì gửi ảnh cho chủ dự án xem.
