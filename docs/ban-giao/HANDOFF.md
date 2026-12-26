# Bản bàn giao

## Mục tiêu hiện tại
Dựng xong nền móng (NM-1 đến NM-8) trước khi viết tính năng đầu tiên. Mục kế tiếp là khung repo chạy được.

## Trạng thái tác vụ
NM-1, NM-2, NM-3 xong. NM-3 ở [PR 5](https://github.com/duochou042004/bep-va-ly/pull/5), đã merge. Các tác vụ khác ở [backlog](../backlog.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `bd3d2cb`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
QD-30 đến QD-32 trong [nhật ký quyết định](../quyet-dinh.md), đều do Claude quyết ở NM-3. QD-30 thêm hai dạng thẻ trên KDS, chủ dự án đã được báo nhưng chưa trả lời riêng.

## Kết quả kiểm tra
Bằng chứng ở [NM-3](../bang-chung/NM-3.md). Chạy lại:
- `node scripts/check-docs.mjs`, mong đợi dòng bắt đầu bằng `ĐẠT`.
- `node spikes/nm-3-du-lieu/kiem-tra.mjs`, mong đợi dòng cuối `ĐẠT: thiết kế NM-3`. Cần Docker hoặc Podman, lần đầu tải image `postgres:18.7-trixie`.

## Rủi ro và điều chưa kiểm chứng
- Mục "Chưa kiểm chứng" trong [bằng chứng NM-3](../bang-chung/NM-3.md), và bảng rủi ro trong [van-hanh.md](../van-hanh.md).
- Mục "Điểm brief chưa nói rõ" trong [đặc tả](../dac-ta.md): chủ dự án chưa trả lời riêng từng điểm. Đang dùng cách ghi trong bảng.
- Chưa có CI cho tới NM-5, nên phải tự chạy kiểm tra trước khi merge.
- Bản sao GitLab đang để riêng tư, chủ dự án chưa nói muốn công khai hay không.

## Bước tiếp theo
NM-4. Tạo nhánh `task/nm-4-khung-repo` từ `develop`. Cây thư mục ở brief §7.7, phiên bản ở mục "Phiên bản ghim" trong [kien-truc.md](../kien-truc.md), tiêu chí ở file nhiệm vụ §3.5. Chưa tạo bảng nghiệp vụ: đó là việc của T-001.
