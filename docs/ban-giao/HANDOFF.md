# Bản bàn giao

## Mục tiêu hiện tại
Dựng xong nền móng (NM-1 đến NM-8) trước khi viết tính năng đầu tiên. NM-6 (thử rủi ro kỹ thuật) gần xong: còn đánh giá vòng 2 và merge.

## Trạng thái tác vụ
NM-1 đến NM-5 xong. NM-6 đang làm trên nhánh riêng, nên [backlog](../backlog.md) trên `develop` vẫn ghi `chờ`. Nhánh đó cũng thêm tác vụ NM-9.

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: `task/nm-6-thu-rui-ro` tại `7419936`
- Commit công việc: `dd7959d`

## Chưa commit, chưa push, chưa merge
Mọi thứ đã commit và push. Chưa merge: `task/nm-6-thu-rui-ro`. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
Nằm trong `docs/quyet-dinh.md` của nhánh NM-6, chưa có trên `develop`: 37 (hỏi quầy pha trước khi in phiếu dải đen sau khi POS tải lại), 38 (trang POS vẽ phiếu thành ảnh), 39 (chủ dự án chốt 28/12/2026: chưa trả tiền Cloudflare khi đang dựng phần mềm, phần S4 trên Cloudflare thật chuyển sang NM-9).

## Kết quả kiểm tra
- S1, S2, S3 đạt. S4 đạt phần chạy tại máy, chưa kết luận được về Cloudflare. Số đo ở mục "Số đo NM-6" trong `docs/quyet-dinh.md` của nhánh.
- Agent `danh-gia` vòng 1 tại `0761134`: KHÔNG ĐẠT, 4 lỗi nhỏ. Cả 4 đã sửa ở `7419936`:
  1. Cổng và đầu vào của chương trình in chưa ghi trong `docs/du-lieu-api.md`.
  2. `measure.mjs` của S4 chưa kiểm ngưỡng 10 ms tới database.
  3. Câu về service worker ở S3 thiếu điều kiện. Đã thêm phép thử.
  4. Lỗi của luật cũ ở S1 không lặp lại được. Đã thêm tình huống ép sẵn: luật cũ hỏng 3/3, luật mới 0/3.
- Sau khi sửa: S1 đạt 6/6 hạt giống, S3 đạt, `pnpm check` mã thoát 0. Vòng 2 chưa chạy.
- Phiên này chạy bằng Podman 5.8 trên Linux, đạt.

## Rủi ro và điều chưa kiểm chứng
- Dòng kiểm 10 ms mới trong `measure.mjs` chưa chạy, mới kiểm cú pháp.
- Chưa thử: in giấy thật, Chrome trên Windows, mạng của quán, mọi thứ trên Cloudflare thật, cách sửa khi bấm nhầm Block, macOS.
- **Không đi theo Git:** `.env` (tạo lại từ `.env.example`), đăng nhập `gh` và `glab`, database dev (chưa có dữ liệu cần giữ).
- **CI:** `main` và `develop` bắt buộc check `check` và `gitleaks`. PR sửa `ci.yml` hoặc lệnh `check:*` có thể tự làm check xanh, phải xem kỹ.
- Mục "Chưa kiểm chứng" trong [bằng chứng NM-5](../bang-chung/NM-5.md) và [NM-4](../bang-chung/NM-4.md), và bảng rủi ro trong [van-hanh.md](../van-hanh.md).
- Mục "Điểm brief chưa nói rõ" trong [đặc tả](../dac-ta.md): chủ dự án chưa trả lời riêng từng điểm. Đang dùng cách ghi trong bảng.
- Mọi clone trên một máy dùng chung database dev. T-001 phải tách database test trước khi có test ghi dữ liệu.
- Hub `/hubs/store` chưa có đăng nhập, chỉ gửi tin thử cho chính kết nối vừa vào.
- Script `dev` của `apps/web` dùng `--ignore-lock` để Astro không tự chạy nền, đừng bỏ.
- Dừng `pnpm dev` bằng đúng mã tiến trình đã khởi động, không tìm bằng `pgrep -f`, vì có thể trúng ứng dụng Claude.
- Bản sao GitLab đang để riêng tư, chủ dự án chưa nói muốn công khai hay không.

## Bước tiếp theo
`git switch task/nm-6-thu-rui-ro`, gọi agent `danh-gia` vòng 2 (commit gốc `62a05bb`). Đạt thì theo skill `hoan-thanh`: viết `docs/bang-chung/NM-6.md`, đổi NM-6 thành `xong`, PR, merge. Không đạt thì dừng và hỏi chủ dự án, vì đã hết 2 vòng. Sau đó làm NM-7. NM-9 chờ chủ dự án đồng ý trả gói 5 USD/tháng.
