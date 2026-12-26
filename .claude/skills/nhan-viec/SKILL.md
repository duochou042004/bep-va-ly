---
name: nhan-viec
description: Nhận việc ở đầu phiên cho dự án Bếp & Ly. Dùng khi bắt đầu phiên mới, khi nhận prompt bàn giao, hoặc khi người dùng nói làm tiếp.
---

1. `git fetch --all --prune`, rồi xem `git status`, nhánh và commit hiện tại.
2. Máy mới hoặc clone mới: `sh scripts/setup-clone.sh`.
3. Đọc `docs/ban-giao/HANDOFF.md`. So nhánh, commit và PR đang mở (`gh pr list`) với thực tế. HANDOFF ghi commit công việc cuối, nên HEAD hơn vài commit chỉ gồm `docs/` là bình thường.
4. Chạy `node scripts/check-docs.mjs`, và lệnh kiểm tra ghi trong HANDOFF.
5. Thực tế khác bản bàn giao: tin thực tế, báo chỗ khác cho chủ dự án. Khác biệt có thể làm mất việc thì dừng.
6. Chọn tác vụ: đang `đang làm` thì làm tiếp, không thì lấy tác vụ `chờ` đầu tiên có đủ "Cần trước".
7. Tạo nhánh `task/<mã>-<tên>` từ `develop` mới nhất, đổi trạng thái thành `đang làm`, làm theo `docs/quy-trinh.md`.

Báo ngắn bằng tiếng Anh: kết quả kiểm tra, tác vụ đã chọn, kế hoạch ngắn. Rồi bắt đầu, không chờ.
