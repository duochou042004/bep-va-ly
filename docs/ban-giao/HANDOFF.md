# Bản bàn giao

## Mục tiêu hiện tại
Dựng xong nền móng (NM-1 đến NM-8) trước khi viết tính năng đầu tiên. Mục kế tiếp là kiến trúc, dữ liệu và hợp đồng API.

## Trạng thái tác vụ
NM-1 và NM-2 xong. NM-2 ở [PR 3](https://github.com/duochou042004/bep-va-ly/pull/3), đã merge. Các tác vụ khác ở [backlog](../backlog.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `21dff6e`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
QD-25 đến QD-29 trong [nhật ký quyết định](../quyet-dinh.md). Chủ dự án đã đồng ý luồng thao tác (QD-28), không cần hỏi lại. Phần nhìn chưa duyệt, làm từ T-003 theo QD-29.

## Kết quả kiểm tra
Bằng chứng ở [NM-2](../bang-chung/NM-2.md). Chạy lại: `node scripts/check-docs.mjs`, mong đợi dòng bắt đầu bằng `ĐẠT`.

## Rủi ro và điều chưa kiểm chứng
- Mục "Chưa kiểm chứng" trong [bằng chứng NM-2](../bang-chung/NM-2.md), và bảng rủi ro trong [van-hanh.md](../van-hanh.md).
- Mục "Điểm brief chưa nói rõ" trong [đặc tả](../dac-ta.md): chủ dự án đã được báo các lựa chọn về báo hết món, topping và cách hoàn tiền, nhưng chưa trả lời riêng từng điểm. Đang dùng cách ghi trong bảng.
- Chưa có CI cho tới NM-5, nên phải tự chạy kiểm tra trước khi merge.
- Bản sao GitLab đang để riêng tư, chủ dự án chưa nói muốn công khai hay không.

## Bước tiếp theo
NM-3. Tạo nhánh `task/nm-3-kien-truc` từ `develop`. Bắt đầu từ các tiêu chí khó nhất cho dữ liệu trong [đặc tả](../dac-ta.md): OF-2b, BH-7e, BH-8d, HT-2c, CA-2e, CA-3b, OF-1b.
