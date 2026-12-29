# Bản bàn giao

## Mục tiêu hiện tại
Dựng xong nền móng (NM-1 đến NM-8) trước khi viết tính năng đầu tiên. Chỉ còn NM-8, nghiệm thu bàn giao giữa hai phiên.

## Trạng thái tác vụ
NM-1 đến NM-7 xong. NM-8 chưa bắt đầu. NM-9 `chặn` cho tới khi chủ dự án đồng ý trả gói 5 USD/tháng. Danh sách ở [backlog](../backlog.md), chi tiết T-001 đến T-005 ở [tac-vu.md](../tac-vu.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `6bfb0cf`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
QD-37 đến QD-42 trong [nhật ký quyết định](../quyet-dinh.md). QD-39 do chủ dự án chốt, các mục còn lại Claude quyết. T-001 dựa vào QD-41 (migration SQL viết tay) và QD-42 (danh tính trước khi có đăng nhập).

## Kết quả kiểm tra
- NM-6: agent `danh-gia` ĐẠT vòng 2, xem [bằng chứng](../bang-chung/NM-6.md).
- NM-7: agent `danh-gia` ĐẠT vòng 2, xem [bằng chứng](../bang-chung/NM-7.md).
- `pnpm check` mã thoát 0 tại máy và trên CI.

## Rủi ro và điều chưa kiểm chứng
- **Hook ngưỡng context** mới chạy từ phiên này, đã tự nhắc thật ở 253K. Chưa thấy nó chặn kết thúc ở 300K thật trên ứng dụng desktop. Một lỗi nhỏ còn lại ghi trong bằng chứng NM-7: định dạng file ghi phiên đổi giữa phiên thì hook lùi về số cũ thay vì báo.
- **Nguồn cho NM-8:** phiên trước để dở NM-6, phiên này chỉ nhận prompt rồi làm xong và merge. Đó là một lần bàn giao thật, dùng được làm bằng chứng cho phần đầu của NM-8. Còn phải thử ba lỗi cài sẵn, danh sách ở Bước 4 trong [tài liệu chuẩn bị](../nguon/Bep-Va-Ly-Chuan-Bi-Phat-Trien.md).
- Chưa thử: in giấy thật, Chrome trên Windows, mạng của quán, mọi thứ trên Cloudflare thật, macOS.
- **Không đi theo Git:** `.env` (tạo lại từ `.env.example`), đăng nhập `gh` và `glab`, database dev (chưa có dữ liệu cần giữ).
- **CI:** `main` và `develop` bắt buộc check `check` và `gitleaks`. PR sửa `ci.yml` hoặc lệnh `check:*` có thể tự làm check xanh, phải xem kỹ.
- Mục "Chưa kiểm chứng" trong [bằng chứng NM-5](../bang-chung/NM-5.md) và [NM-4](../bang-chung/NM-4.md), và bảng rủi ro trong [van-hanh.md](../van-hanh.md).
- Mục "Điểm brief chưa nói rõ" trong [đặc tả](../dac-ta.md): chủ dự án chưa trả lời riêng từng điểm. Đang dùng cách ghi trong bảng.
- Mọi clone trên một máy dùng chung database dev. T-001 tách database test trước khi có test ghi dữ liệu.
- Hub `/hubs/store` chưa có đăng nhập, chỉ gửi tin thử cho chính kết nối vừa vào. T-004 thay.
- Script `dev` của `apps/web` dùng `--ignore-lock` để Astro không tự chạy nền, đừng bỏ.
- Dừng `pnpm dev` bằng đúng mã tiến trình đã khởi động, không tìm bằng `pgrep -f`, vì có thể trúng ứng dụng Claude.
- Bản sao GitLab đang để riêng tư, chủ dự án chưa nói muốn công khai hay không.

## Bước tiếp theo
Làm NM-8 trên nhánh `task/nm-8-nghiem-thu-ban-giao`: thử ba lỗi cài sẵn trên bản clone tạm (bàn giao ghi sai commit, đánh dấu xong khi thiếu bằng chứng, prompt từ 4.000 ký tự), gom bằng chứng của lần bàn giao NM-6, gọi agent `danh-gia`. NM-8 merge xong thì làm T-001 theo [tac-vu.md](../tac-vu.md).
