---
name: ban-giao
description: Bàn giao phiên làm việc của dự án Bếp & Ly, để phiên sau hoặc máy khác làm tiếp an toàn. Dùng khi context từ 250K, khi chủ dự án muốn dừng, đổi máy, hoặc phiên kết thúc.
---

1. **Có việc dở:** commit `wip(...)` lên nhánh tác vụ và push. **Không mở PR, không merge** nhánh đó. Không để gì trong stash hay file chưa commit.
2. Luôn viết bản bàn giao trên nhánh riêng tách từ `develop` mới nhất: `git switch develop && git pull && git switch -c task/ban-giao-<ngày>`. Nhánh này chỉ sửa `docs/`.
3. Điền "Context sau merge" còn thiếu trong `docs/bang-chung/`.
4. Ghi đè `docs/ban-giao/HANDOFF.md`, giữ nguyên các tiêu đề. Trỏ tới tài liệu, không chép. "Commit công việc" là commit cuối trên `develop` trước khi bàn giao. "Việc dở" ghi `không có`, hoặc nhánh và commit `wip` đã push. Mọi nhánh `task/` hay `hotfix/` chưa merge đều phải được nhắc tên trong dấu `` ` ``.
5. Ghi đè `docs/ban-giao/PROMPT.md`: **tiếng Anh**, dưới 4.000 ký tự, nhắm 3.500, không có đường dẫn riêng của máy, không secret, giữ các tiêu đề viết hoa.
6. `node scripts/check-docs.mjs`, commit, push, PR vào `develop`, merge như bước 6 của skill `hoan-thanh`, `git switch develop && git pull`, `sh scripts/sync-gitlab.sh`.
7. Trên `develop` mới nhất: `node scripts/check-docs.mjs --handoff` phải đạt.
8. Câu trả lời cuối: in nguyên văn `PROMPT.md` trong một khối code, kèm số ký tự đã đếm.
