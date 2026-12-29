# Quy trình làm việc

## Nhánh

| Nhánh | Dùng để | Ai đưa code vào |
|---|---|---|
| `main` | Chỉ các bản phát hành, mỗi bản có tag `vX.Y.Z` | PR từ `develop` hoặc `hotfix/*`, **sau khi chủ dự án đồng ý phát hành** |
| `develop` | Nhánh mặc định, gộp việc đã đạt | PR từ nhánh tác vụ, Claude tự merge |
| `task/<mã>-<tên>` | Một tác vụ, sống ngắn, xóa sau khi merge | Push tự do |
| `hotfix/<tên>` | Sửa gấp bản đang chạy, tách từ `main` | Merge vào `main`, rồi merge ngược về `develop` |

- `main` và `develop` không nhận push thẳng, push ép hay xóa nhánh. GitHub chặn bằng ruleset.
- PR chỉ merge được khi hai check `check` và `gitleaks` xanh và nhánh đã có code mới nhất của nhánh đích. Bị báo cũ thì `gh pr update-branch`, rồi chờ CI chạy lại.
- Merge bằng **merge commit**, không squash hay rebase, để mã commit trong bằng chứng còn tra được.
- Commit: `loại(phạm vi): mô tả [mã]`, ví dụ `feat(orders): chống gửi trùng đơn [T-002]`. Loại: `feat`, `fix`, `docs`, `test`, `chore`, `refactor`, `ci`.
- Repo **công khai**: không ghi dữ liệu khách, số tài khoản, email cá nhân hay secret. Email commit dùng địa chỉ `noreply` của GitHub.

## Vòng phát triển cho mọi tác vụ

1. **Kế hoạch ngắn:** tối đa 10 dòng, gồm yêu cầu, file sẽ sửa, cách kiểm tra.
2. **Làm** trên nhánh tác vụ, commit nhỏ, push thường xuyên.
3. **Đánh giá:** gọi agent `danh-gia` với đúng ba thứ: mã tác vụ, nhánh, commit gốc. Không gửi báo cáo của người làm.
4. **Sửa** rồi đánh giá lại. Quá 2 vòng chưa đạt thì dừng và hỏi.
5. **Bằng chứng:** `docs/bang-chung/<mã>.md`, rồi đổi trạng thái trong backlog.
6. **Merge** vào `develop` khi đủ: kiểm tra đạt, CI xanh, agent kết luận ĐẠT.
7. **Đồng bộ GitLab:** `sh scripts/sync-gitlab.sh`.

## Khi nào phải dừng để hỏi

Ngoài danh sách này, Claude tự quyết và làm tiếp.

- Phát hành vào `main`.
- Tốn tiền, tạo tài nguyên cloud, đăng ký tài khoản, tạo khóa truy cập.
- Xóa dữ liệu không khôi phục được, hoặc ghi đè lịch sử Git đã push.
- Đổi cấu hình máy hoặc tài khoản ngoài thư mục dự án.
- Phát hiện điều làm thay đổi thiết kế đã duyệt. Bổ sung chi tiết cho thiết kế thì không cần hỏi.
- Đổi mục [Chốt], hoặc thêm tính năng không có mã yêu cầu.
- Luồng thao tác màn hình lần đầu (NM-2), vì chủ dự án cần xem trước.
- Đánh giá không đạt sau 2 vòng sửa.

## Phát hành và quay lui

1. Mở PR `develop` → `main`, liệt kê tác vụ và migration, chờ chủ dự án đồng ý.
2. Merge, gắn tag `vX.Y.Z` trên `main`, chạy `sync-gitlab.sh`. Deploy theo [van-hanh.md](van-hanh.md).
3. Quay lui: deploy lại tag trước. Lỗi trên `develop` thì `git revert -m 1 <merge>` qua PR.

## GitHub và GitLab

- GitHub (`origin`) là nơi làm việc duy nhất: PR, CI, ruleset.
- GitLab (`gitlab`) là bản sao của `main`, `develop` và tag, đã tắt CI. Không commit thẳng lên GitLab.
- Script đồng bộ không push ép. Bị từ chối nghĩa là GitLab có commit lạ, phải xem trước khi làm tiếp.

## Context và bàn giao

| Mức đang chiếm | Hành động |
|---|---|
| Dưới 250K | Làm bình thường, ghi mức context sau mỗi lần merge |
| 250K – dưới 300K | Làm xong vòng tác vụ hiện tại rồi bàn giao |
| Từ 300K (giới hạn mềm) | Không nhận tác vụ mới. Hoàn thành hoặc tạm dừng an toàn bước đang làm, rồi bàn giao |
| Từ 400K (giới hạn cứng) | Bàn giao phải đã xong. Không làm thêm gì |

- **Đo:** công cụ `get_usage` trên ứng dụng desktop, `/context` trong terminal.
- **Hook tự nhắc** (`scripts/context-guard.mjs`, QD-40): báo mức và việc phải làm khi có tin nhắn mới, và giữa lượt sau mỗi 50K. Từ 300K, kết thúc lượt mà `check-docs.mjs --handoff` chưa đạt thì bị chặn, mỗi mốc 50K một lần. Hook chỉ nhắc, không thay việc tự đo: Claude Code cho qua khi hook lỗi.
- `.claude/settings.json` ghim điểm tự nén ở 1M, vì mặc định là khoảng 367K, thấp hơn giới hạn cứng.
- **Đổi máy an toàn:** bàn giao chỉ đạt khi mọi thứ đã push. Việc dở nằm ở commit `wip` trên nhánh tác vụ đã push, **không merge vào `develop`**, không để trong stash hay file chưa commit. Bản bàn giao luôn nằm trên `develop` và ghi tên nhánh dở, nên máy mới clone về là thấy. `node scripts/check-docs.mjs --handoff` kiểm tra điều này.
- Máy nhận chạy `sh scripts/setup-clone.sh` một lần, rồi làm theo `PROMPT.md`.
- **Hai phiên song song:** mỗi phiên một worktree và một tác vụ. Chỉ một phiên được ghi `docs/ban-giao/`.
- **Phiên đứt đột ngột:** phiên sau dựng lại từ nhánh đã push, backlog và PR. Thực tế khác bản bàn giao thì tin thực tế và báo lại.
