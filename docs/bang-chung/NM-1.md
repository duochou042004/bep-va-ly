# Bằng chứng NM-1
- Commit: 7ac4a58
- Thời điểm: 2026-12-26 23:54 (+07:00)
- Đánh giá: ĐẠT (vòng 2, và đánh giá lại phần sửa thêm)
- Context sau merge: 321.681 token (đo bằng `get_usage`)

## Lệnh và kết quả
| Lệnh | Kết quả |
|---|---|
| `sh scripts/setup-clone.sh` trên clone mới, chạy hai lần | Đạt, cả khi email máy là Gmail và khi máy chỉ có Podman (giả lập) |
| `node scripts/check-docs.mjs` | ĐẠT: 38 yêu cầu, 29 tác vụ |
| 33 trường hợp cố tình sai cho `check-docs.mjs` | Bắt đúng tất cả, gồm prompt 3.999 (qua) và 4.000 ký tự (chặn) |
| Commit có secret giả, email Gmail, tài liệu hỏng | Bị chặn. Commit `wip` chỉ bỏ qua phần tài liệu |
| `git push origin <nhánh>:develop` | GitHub từ chối, lỗi GH013 |
| `sh scripts/sync-gitlab.sh` | `main` và `develop` khớp. Có commit lạ thì dừng, không push ép |
| Bàn giao việc dở từ máy A sang máy B (hai clone) | B tìm đúng nhánh và commit. Không có code dở trên `develop` |

## Kết luận của agent đánh giá
- **Vòng 1, `64da571`: KHÔNG ĐẠT.** Bốn lỗi: prompt rỗng vẫn qua, bảng trạng thái trái QD-20, thiếu hai quy tắc dừng để hỏi, quy trình bàn giao có thể đưa code dở vào `develop`.
- **Vòng 2, `d17a4c3`: ĐẠT.** Không còn lỗi bắt buộc.
- **Đánh giá lại, `7ac4a58`: ĐẠT.** Không có lỗi mới. Góp ý còn lại đã ghi vào NM-5.

Sau `7ac4a58` chỉ sửa chữ trong README, hai skill, backlog và file này, không đánh giá lại.

## Chưa kiểm chứng
- Đổi sang một máy thật khác. Mới thử bằng hai clone trên cùng máy, NM-8 thử giữa hai phiên thật.
- Điểm tự nén 1M có hiệu lực trên máy chưa cài sẵn.
- Giá PostgreSQL ở Singapore và các quy định thuế.
