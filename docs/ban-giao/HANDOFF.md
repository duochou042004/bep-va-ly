# Bản bàn giao

## Mục tiêu hiện tại
Dựng xong nền móng (NM-1 đến NM-8) trước khi viết tính năng đầu tiên. Mục kế tiếp là đặc tả đầy đủ và bản phác để chủ dự án duyệt luồng thao tác.

## Trạng thái tác vụ
NM-1 xong, [PR 1](https://github.com/duochou042004/bep-va-ly/pull/1) đã merge. Các tác vụ khác ở [backlog](../backlog.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `5c9921e`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
QD-01 đến QD-24 trong [nhật ký quyết định](../quyet-dinh.md). Chủ dự án đã duyệt toàn bộ thiết kế và các lựa chọn khuyên dùng ngày 26/12/2026, không cần hỏi lại.

## Kết quả kiểm tra
Bằng chứng ở [NM-1](../bang-chung/NM-1.md). Chạy lại: `node scripts/check-docs.mjs`, mong đợi dòng bắt đầu bằng `ĐẠT`.

## Rủi ro và điều chưa kiểm chứng
- Mục "Chưa kiểm chứng" trong [bằng chứng NM-1](../bang-chung/NM-1.md), và bảng rủi ro trong [van-hanh.md](../van-hanh.md).
- Chưa có CI cho tới NM-5, nên phải tự chạy kiểm tra trước khi merge.
- Bản sao GitLab đang để riêng tư, chủ dự án chưa nói muốn công khai hay không.

## Bước tiếp theo
NM-2. Tạo nhánh `task/nm-2-dac-ta` từ `develop`, bắt đầu bằng tiêu chí cho các trường hợp khó trong `docs/dac-ta.md`, rồi làm bản phác bấm thử theo `docs/man-hinh.md` để chủ dự án xem.
