# Bản bàn giao

## Mục tiêu hiện tại
Dựng xong nền móng (NM-1 đến NM-8) trước khi viết tính năng đầu tiên. Mục kế tiếp là thử rủi ro kỹ thuật. Chủ dự án chuyển sang máy mới từ phiên sau.

## Trạng thái tác vụ
NM-1 đến NM-5 xong. NM-5 ở [PR 9](https://github.com/duochou042004/bep-va-ly/pull/9), [PR 11](https://github.com/duochou042004/bep-va-ly/pull/11) bổ sung README cho máy mới, đều đã merge. Các tác vụ khác ở [backlog](../backlog.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `dd7959d`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
QD-35 (CI) và QD-36 (deploy) trong [nhật ký quyết định](../quyet-dinh.md), đều do Claude quyết ở NM-5. Thêm tác vụ T-022 để dựng pipeline deploy.

## Kết quả kiểm tra
Bằng chứng ở [NM-5](../bang-chung/NM-5.md). Cài máy theo [README](../../README.md), rồi chạy lại:
- `pnpm check`, mong đợi mã thoát 0. Cần Docker hoặc Podman.
- `sh scripts/sync-gitlab.sh`, mong đợi `main khớp` và `develop khớp`. Lệnh này chứng tỏ máy mới đã đăng nhập đủ GitHub và GitLab.

## Rủi ro và điều chưa kiểm chứng
- **Đổi máy:** đã làm theo README trên một clone mới ở máy cũ và đạt, nhưng máy cũ vốn đã đăng nhập sẵn. Podman và macOS chưa thử.
- **Không đi theo Git:** `.env` (tạo lại từ `.env.example`), đăng nhập `gh` và `glab`, database dev (chưa có dữ liệu cần giữ), và cài đặt riêng `.claude/settings.local.json` (chỉ bật plugin ponytail, không bắt buộc).
- **CI:** `main` và `develop` bắt buộc check `check` và `gitleaks`. Đổi tên job thì phải đổi ruleset. PR sửa `ci.yml` hoặc lệnh `check:*` có thể tự làm check xanh, phải xem kỹ.
- Mục "Chưa kiểm chứng" trong [bằng chứng NM-5](../bang-chung/NM-5.md) và [NM-4](../bang-chung/NM-4.md), và bảng rủi ro trong [van-hanh.md](../van-hanh.md).
- Mục "Điểm brief chưa nói rõ" trong [đặc tả](../dac-ta.md): chủ dự án chưa trả lời riêng từng điểm. Đang dùng cách ghi trong bảng.
- Mọi clone và worktree trên một máy dùng chung database dev. Test API cũng chạy trên database đó. Hiện test chỉ đọc, T-001 phải tách database test trước khi có test ghi dữ liệu.
- Hub `/hubs/store` chưa có đăng nhập, chỉ gửi tin thử cho chính kết nối vừa vào.
- Astro tự đưa `astro dev` ra chạy nền khi thấy agent AI. Script `dev` của `apps/web` dùng `--ignore-lock` để tránh, đừng bỏ.
- Dừng `pnpm dev` bằng đúng mã tiến trình đã khởi động. Đừng tìm bằng `pgrep -f` rồi gửi tín hiệu cho cả nhóm, vì có thể trúng ứng dụng Claude.
- Bản sao GitLab đang để riêng tư, chủ dự án chưa nói muốn công khai hay không.

## Bước tiếp theo
NM-6. Tạo nhánh `task/nm-6-thu-rui-ro` từ `develop`. Câu hỏi và ngưỡng đạt của S1 đến S4 ở [van-hanh.md](../van-hanh.md), mục "Thử rủi ro kỹ thuật". Làm S1, S2, S3 trước. S4 phải được chủ dự án đồng ý rồi mới tạo tài nguyên.
