---
name: hoan-thanh
description: Hoàn thành một tác vụ của dự án Bếp & Ly, gồm kiểm tra, đánh giá độc lập, bằng chứng, merge vào develop và đồng bộ GitLab. Dùng khi phần làm của tác vụ đã xong.
---

1. Chạy kiểm tra của tác vụ và `node scripts/check-docs.mjs`. Commit, push nhánh.
2. Gọi agent `danh-gia` với mã tác vụ, nhánh, commit gốc. Ghi `git status` trước và sau để chắc agent không sửa gì.
3. KHÔNG ĐẠT: sửa rồi đánh giá lại, tối đa 2 vòng. Vẫn hỏng thì dừng và hỏi.
4. Ghi `docs/bang-chung/<mã>.md`:

   ```
   # Bằng chứng <mã>
   - Commit: <mã commit đã được đánh giá>
   - Thời điểm: <YYYY-MM-DD HH:MM, múi giờ>
   - Đánh giá: ĐẠT (vòng <n>)
   - Context sau merge: chờ ghi

   ## Lệnh và kết quả
   ## Kết luận của agent đánh giá
   ## Chưa kiểm chứng
   ```
5. Đổi trạng thái thành `xong`. Commit, push, mở PR vào `develop` theo mẫu.
6. CI xanh (`gh pr checks --watch`) thì `gh pr merge --merge --delete-branch --author-email "$(git config user.email)"`. Không squash. Cần `--author-email` vì hook không chạy cho merge commit do GitHub tạo.
7. `git switch develop && git pull`, rồi `sh scripts/sync-gitlab.sh`.
8. Đo context. Con số đi vào bằng chứng ở commit kế tiếp. Từ 250K thì chuyển sang skill `ban-giao`.
