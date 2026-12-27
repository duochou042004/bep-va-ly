# Bằng chứng NM-5
- Commit: bea163a
- Thời điểm: 2026-12-27 19:24 (+07:00)
- Đánh giá: ĐẠT (vòng 1)
- Context sau merge: 176.359 token (đo bằng `get_usage`)

## Lệnh và kết quả

### PR cố tình sai: [PR 10](https://github.com/duochou042004/bep-va-ly/pull/10), đã đóng, không merge
Tạo từ một clone không bật hook, để giống người quên chạy `setup-clone.sh`. Mỗi lần đều gọi thẳng API merge bằng tài khoản chủ repo.

| Trạng thái PR | Check | GitHub trả lời lệnh merge |
|---|---|---|
| CI chưa chạy xong | cả hai đang chờ | 405, `2 of 2 required status checks are queued` |
| Hàm giờ bị sửa sai múi giờ, `d38d5a7` | [`check` đỏ](https://github.com/duochou042004/bep-va-ly/actions/runs/52106373339): `actual: '17:05:09'`, `expected: '00:05:09'`. `gitleaks` xanh | 405, `Required status check "check" is failing` |
| Code đúng lại, thêm chuỗi ngẫu nhiên giống secret, `e120822` | `check` xanh. [`gitleaks` đỏ](https://github.com/duochou042004/bep-va-ly/actions/runs/52106550172): `generic-api-key`, `khoa-gia.txt` | 405, `Required status check "gitleaks" is failing` |

`develop` giữ nguyên `090fd38` sau cả ba lần. Chuyển PR này sang `main` thì GitHub cũng báo `BLOCKED`, chỉ xem trạng thái, không thử merge.

### Các phần khác

| Việc | Kết quả |
|---|---|
| CI trên máy sạch, [lần chạy đầu](https://github.com/duochou042004/bep-va-ly/actions/runs/52106092305) | Đạt: `check` 1 phút 36 giây, `gitleaks` 9 giây, quét 30 commit. Token chỉ có quyền đọc |
| Ruleset `main va develop` | Đã thêm `check` và `gitleaks`, chỉ nhận kết quả từ GitHub Actions, bắt nhánh phải mới nhất. Các luật cũ giữ nguyên, không ai được bỏ qua |
| `git merge` một nhánh có secret giả | Trước khi sửa: merge được. Sau khi sửa: hook chặn. Merge sạch vẫn qua |
| `setup-clone.sh` khi thiếu `gh`, `glab`, `gitleaks` | Trước: chỉ báo chưa đặt được email. Sau: `THIẾU: gh glab gitleaks` |
| `check-docs.mjs --handoff` khi worktree bị xóa tay | Trước: báo nhầm là còn file chưa commit. Sau: báo đã bị xóa tay, kèm lệnh dọn |
| gitleaks khi Git lỗi hoặc secret nằm trong phần sửa tay lúc gộp nhánh | Mặc định đều cho qua, đã thử. CI có thêm bước chặn trường hợp đầu và dùng `-m` cho trường hợp sau |

## Kết luận của agent đánh giá
**Vòng 1, `bea163a`: ĐẠT.** Không có lỗi bắt buộc. Agent tự chạy lại `pnpm check` trên clone mới, khối lệnh gitleaks của CI, hook, hai script, và đối chiếu PR 10 với GitHub.

Đã làm theo góp ý: thêm `ci.yml` vào danh sách file ghim phiên bản. Chưa làm, vì hiếm gặp và không làm mất việc: `check-docs.mjs --handoff` báo chưa đúng khi worktree còn thư mục nhưng mất file `.git`, và lệnh dọn không đủ khi worktree đang bị khóa.

Sau `bea163a` chỉ sửa chữ trong `docs/`, không đánh giá lại.

## Chưa kiểm chứng
- Pipeline deploy và quay lui mới là thiết kế, chưa dựng. Những điều phải thử nằm ở [van-hanh.md](../van-hanh.md).
- Bước chặn khi gitleaks không quét được mới thử ở máy dev, chưa thấy hỏng thật trên CI.
- PR từ fork của người ngoài.
- Agent không tự thấy được ba câu trả lời 405, vì PR 10 đã đóng.
- PR sửa chính `ci.yml` hoặc các lệnh `check:*` có thể tự làm check xanh. GitHub không chặn được, phải xem kỹ loại PR này.
