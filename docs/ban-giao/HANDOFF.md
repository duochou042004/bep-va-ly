# Bản bàn giao

## Mục tiêu hiện tại
Dựng xong nền móng (NM-1 đến NM-8) trước khi viết tính năng đầu tiên. Mục kế tiếp là CI.

## Trạng thái tác vụ
NM-1 đến NM-4 xong. NM-4 ở [PR 7](https://github.com/duochou042004/bep-va-ly/pull/7), đã merge. Các tác vụ khác ở [backlog](../backlog.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `cdd8596`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
QD-33 và QD-34 trong [nhật ký quyết định](../quyet-dinh.md), đều do Claude quyết ở NM-4.

## Kết quả kiểm tra
Bằng chứng ở [NM-4](../bang-chung/NM-4.md). Cài máy theo [README](../../README.md), rồi chạy lại:
- `pnpm check`, mong đợi mã thoát 0. Cần Docker hoặc Podman.
- `node spikes/nm-3-du-lieu/kiem-tra.mjs`, mong đợi dòng cuối `ĐẠT: thiết kế NM-3`.

## Rủi ro và điều chưa kiểm chứng
- Mục "Chưa kiểm chứng" trong [bằng chứng NM-4](../bang-chung/NM-4.md), và bảng rủi ro trong [van-hanh.md](../van-hanh.md).
- Mục "Điểm brief chưa nói rõ" trong [đặc tả](../dac-ta.md): chủ dự án chưa trả lời riêng từng điểm. Đang dùng cách ghi trong bảng.
- Mọi clone và worktree trên một máy dùng chung database dev. Test API cũng chạy trên database đó. Hiện test chỉ đọc, T-001 phải tách database test trước khi có test ghi dữ liệu.
- Hub `/hubs/store` chưa có đăng nhập, chỉ gửi tin thử cho chính kết nối vừa vào.
- Astro tự đưa `astro dev` ra chạy nền khi thấy agent AI. Script `dev` của `apps/web` dùng `--ignore-lock` để tránh, đừng bỏ.
- Dừng `pnpm dev` bằng đúng mã tiến trình đã khởi động. Đừng tìm bằng `pgrep -f` rồi gửi tín hiệu cho cả nhóm, vì có thể trúng ứng dụng Claude.
- Chưa có CI cho tới NM-5, nên phải tự chạy `pnpm check` trước khi merge.
- Bản sao GitLab đang để riêng tư, chủ dự án chưa nói muốn công khai hay không.

## Bước tiếp theo
NM-5. Tạo nhánh `task/nm-5-ci` từ `develop`. Tiêu chí ở dòng NM-5 trong backlog và file nhiệm vụ §3.6 đến §3.8. CI chạy đúng `pnpm check`.
