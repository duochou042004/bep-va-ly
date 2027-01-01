# Backlog

Trạng thái: `chờ`, `đang làm`, `xong`, `chặn`. Chỉ ghi `xong` khi có `bang-chung/<mã>.md` với kết luận ĐẠT.
Làm theo thứ tự từ trên xuống, trừ khi cột "Cần trước" chưa xong.

## Nền móng

| Mã | Việc | Cần trước | Xong khi | Trạng thái |
|---|---|---|---|---|
| NM-1 | Git, chỉ dẫn, lưu thiết kế, bàn giao tối thiểu | – | Clone mới chạy được `setup-clone.sh`. `check-docs.mjs` đạt. Prompt dưới 4.000 ký tự. Có repo GitHub công khai và bản sao GitLab | xong |
| NM-2 | Đặc tả đầy đủ và bản phác bấm thử | NM-1 | 10/10 mục giai đoạn 1 truy được. Đủ trường hợp khó ở file nhiệm vụ §3.1. **Chủ dự án đồng ý luồng thao tác** | xong |
| NM-3 | Kiến trúc, dữ liệu, hợp đồng API | NM-2 | Mỗi yêu cầu có bảng và API phục vụ, không cần thêm bảng. Có cách xử lý khi server đã nhận đơn nhưng POS mất phản hồi và đã in phiếu, để không pha hai lần (QD-20) | xong |
| NM-4 | Khung repo: Astro + React → API → PostgreSQL, SignalR | NM-3 | Clone mới, làm đúng README là chạy được. Không có tính năng nghiệp vụ | xong |
| NM-5 | CI trên GitHub, check bắt buộc, thiết kế deploy | NM-4 | PR cố tình sai bị chặn, có bằng chứng. Kèm ba việc nhỏ từ đánh giá NM-1: thêm hook `pre-merge-commit`, `setup-clone.sh` in đủ công cụ thiếu trước khi cần `gh`, báo đúng khi worktree đã bị xóa tay | xong |
| NM-6 | Thử rủi ro S1, S2, S3, S4 | NM-4 | Mỗi thử nghiệm có số đo và kết luận trong nhật ký quyết định. S4 hỏi trước khi tạo tài nguyên, phần phải trả tiền ở NM-9 (QD-39) | xong |
| NM-7 | Hook ngưỡng context, chi tiết tác vụ T-001 đến T-005 | NM-5 | Vượt ngưỡng giả lập thì hook phản ứng đúng. T-001 làm được ngay không cần hỏi | xong |
| NM-8 | Nghiệm thu bàn giao giữa hai phiên | NM-7 | Phiên B chỉ nhận prompt mà làm xong việc dở. Phát hiện đủ ba lỗi cài sẵn | xong |
| NM-9 | S4 trên Cloudflare thật, chọn Containers hay VPS (QD-39) | NM-6, chủ dự án đồng ý trả gói 5 USD/tháng | Đo đủ ngưỡng S4 bằng `spikes/nm-6-s4-containers/measure.mjs`, chọn xong nơi chạy, đã xóa tài nguyên thử | chặn |

## Giai đoạn 1 của brief

T-001 đến T-005 là lát cắt mỏng. Buổi thử tại quán dời sang T-024 (QD-47). Tiêu chí nghiệm thu của mỗi tác vụ là tiêu chí của các yêu cầu nó nhắc tới trong [đặc tả](dac-ta.md). Chi tiết T-024 ở [tac-vu.md](tac-vu.md).

| Mã | Việc | Yêu cầu | Cần trước | Trạng thái |
|---|---|---|---|---|
| T-001 | Bảng menu, dữ liệu mẫu, API đọc menu | BH-1, CH-1 | NM-8 | xong |
| T-002 | API tạo đơn tiền mặt, chống trùng | BH-2, BH-5, BH-7, QD-30, QD-31 | T-001 | xong |
| T-003 | Màn hình POS: chọn món, thu tiền mặt | BH-1, BH-3, BH-5, BH-7, QD-29, QD-30 | T-002 | xong |
| T-004 | KDS và realtime | KD-1, KD-3, QD-30 | T-002 | xong |
| T-023 | Làm lại phần nhìn `/pos` và `/kds` → **chủ dự án chọn hướng, rồi duyệt** | QD-44, QD-45, QD-29 | T-003 | xong |
| T-005 | Gọi số, tự hoàn tất | GS-1, GS-2, QD-46 | T-004, T-023 | xong |
| T-006 | Đăng ký thiết bị, PIN, vai trò | TK-1, TK-2, QD-32, QD-42 | T-002 | xong |
| T-007 | Đăng nhập quản trị hai lớp, trang thiết bị và nhân viên | TK-1, TK-2, TK-3 | T-006 | đang làm |
| T-008 | Mở và đóng ca, nộp/rút két | CA-1, CA-2, CA-4 | T-006 | chờ |
| T-024 | **Thử tại quán** với chủ dự án, bắt buộc xong trước khi nhận tiền thật | GS-1, QD-47 | T-005, T-008 | chờ |
| T-009 | Hủy, hoàn tiền, nhật ký | HT-1, HT-2, HT-3, TK-4, CA-2 | T-008 | chờ |
| T-010 | Giảm giá tay | BH-4 | T-009 | chờ |
| T-011 | Hàng đợi offline và đồng bộ | OF-1, OF-2, OF-3, OF-4, CA-3, BH-7, BH-8, QD-30 | T-008, S1 | chờ |
| T-012 | Quản lý món và danh mục | MN-1 | T-007 | chờ |
| T-013 | Quản lý nhóm tùy chọn | MN-1 | T-012 | chờ |
| T-014 | Tạm hết hàng tức thời | MN-2, BH-8 | T-012 | chờ |
| T-015 | VietQR, nhân viên xác nhận | BH-6, BH-7, BH-8, HT-1, CA-2, OF-4 | T-009, T-011, T-014 | chờ |
| T-016 | KDS đơn chờ lâu | KD-2 | T-004 | chờ |
| T-017 | Chương trình in, phiếu pha chế | IN-1 | S2, S3 | chờ |
| T-018 | Hóa đơn tạm, mở két | IN-2, IN-3 | T-017 | chờ |
| T-019 | Báo cáo doanh thu | BC-1 | T-009 | chờ |
| T-020 | Món bán chạy, theo giờ, mốc 1 tỷ | BC-2, BC-3 | T-019 | chờ |
| T-021 | Sao lưu và thử khôi phục | CH-2 | NM-9 | chờ |
| T-022 | Dựng pipeline deploy và quay lui, mã hóa khóa của cookie (QD-49), xong trước khi quán bán thật | QD-36, QD-49 | T-001, NM-9 | chờ |
