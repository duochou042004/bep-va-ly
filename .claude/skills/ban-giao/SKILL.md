---
name: ban-giao
description: Bàn giao phiên làm việc của dự án Bếp & Ly, để phiên sau hoặc máy khác làm tiếp an toàn. Dùng khi context từ 250K, khi chủ dự án muốn dừng, đổi máy, hoặc phiên kết thúc.
---

1. Việc dở: commit `wip(...)` lên nhánh tác vụ và push. Không để trong stash hay file chưa commit.
2. Tạo nhánh `task/ban-giao-<ngày>` từ `develop` (việc dở thì ghi ngay trên nhánh tác vụ).
3. Điền "Context sau merge" còn thiếu trong `docs/bang-chung/`.
4. Ghi đè `docs/ban-giao/HANDOFF.md`, giữ nguyên các tiêu đề. Trỏ tới tài liệu, không chép. "Commit công việc" là commit trước commit bàn giao.
5. Ghi đè `docs/ban-giao/PROMPT.md`: **tiếng Anh**, dưới 4.000 ký tự, nhắm 3.500, không có đường dẫn riêng của máy, không secret, giữ các tiêu đề viết hoa.
6. `node scripts/check-docs.mjs`, commit, push, PR vào `develop`, merge, `sh scripts/sync-gitlab.sh`.
7. Trên `develop` mới nhất: `node scripts/check-docs.mjs --handoff` phải đạt.
8. Câu trả lời cuối: in nguyên văn `PROMPT.md` trong một khối code, kèm số ký tự đã đếm.
