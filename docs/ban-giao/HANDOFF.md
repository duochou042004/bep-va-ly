# Bản bàn giao

## Mục tiêu hiện tại
Làm lát cắt mỏng T-001 đến T-005 rồi đem ra quán dùng thử. T-001 đã xong, tiếp theo là T-002.

## Trạng thái tác vụ
NM-1 đến NM-8 và T-001 xong. NM-9 `chặn` cho tới khi chủ dự án đồng ý trả gói 5 USD/tháng. Danh sách ở [backlog](../backlog.md), chi tiết T-002 đến T-005 ở [tac-vu.md](../tac-vu.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `a853a3d`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
Không có. T-001 làm theo QD-41 và QD-42 trong [nhật ký quyết định](../quyet-dinh.md).

## Kết quả kiểm tra
- NM-8: agent `danh-gia` ĐẠT vòng 1, xem [bằng chứng](../bang-chung/NM-8.md).
- T-001: agent `danh-gia` ĐẠT vòng 2, xem [bằng chứng](../bang-chung/T-001.md).
- `pnpm check` mã thoát 0 tại máy và trên CI.

## Rủi ro và điều chưa kiểm chứng
- **`0001_schema.sql` và `Schema.cs` đã chạy trên database dev, không sửa nữa.** Đổi bảng hay quyền thì thêm migration mới.
- **T-006 phải tự đặt `Secure`** cho cookie thiết bị và có test ở môi trường khác `Development`, xem bằng chứng T-001.
- **Skill `find-skills`** chủ dự án nhờ cài chưa cài được: công cụ `skills` chặn vì trang skills.sh báo Snyk xếp mức nghiêm trọng (critical). Không dùng `--bypass-audit` khi chủ dự án chưa đồng ý.
- **Hook ngưỡng context** đã nhắc đúng ở 251K. Chưa thấy nó chặn kết thúc lượt ở 300K thật. Hai điểm nhỏ còn lại ở bằng chứng NM-8.
- Chưa thử: in giấy thật, Chrome trên Windows, mạng của quán, mọi thứ trên Cloudflare thật, macOS, build image từ `Dockerfile` sau T-001.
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
Làm T-002 trên nhánh `task/t-002-tao-don` theo [tac-vu.md](../tac-vu.md): `POST /api/orders` tiền mặt và `PUT /api/orders/{id}/confirmation`. Dùng lại `RequireDevice`, `CurrentDevice`, `ApiError` và `ApiFixture` của T-001. Hàm `sell` trong `spikes/nm-3-du-lieu/tinh-huong.sql` là bản mô phỏng của "Server nhận đơn", đã thử gửi trùng đồng thời.
