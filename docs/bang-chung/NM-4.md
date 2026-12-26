# Bằng chứng NM-4
- Commit: e24f73c
- Thời điểm: 2026-12-27 01:00 (+07:00)
- Đánh giá: ĐẠT (vòng 1)
- Context sau merge: 196.225 token (đo bằng `get_usage`, ngay trước khi merge)

## Lệnh và kết quả
| Lệnh | Kết quả |
|---|---|
| Clone mới từ GitHub, làm theo README, cache NuGet và pnpm trống, database mới | `pnpm check` đạt, `pnpm dev` trả giờ database qua `/api/health` |
| `pnpm check` lúc `pnpm dev` đang mở | Đạt |
| Cài lỗi cố ý: hook React, kiểu, định dạng C#, giờ database, logic web, SignalR, thiếu `.env` | Đều bị chặn |
| Dừng `pnpm dev` bằng SIGINT và SIGTERM | Không sót tiến trình, cổng được trả lại |
| `docker build`, chạy image, tắt rồi bật lại database | `200` → `500` → `200`, không cần khởi động lại API |
| `node spikes/nm-3-du-lieu/kiem-tra.mjs` | ĐẠT: thiết kế NM-3 |

## Kết luận của agent đánh giá
**Vòng 1, `e24f73c`: ĐẠT**, 4 góp ý, không có lỗi phải sửa. Agent tự cài 8 lỗi vào bản clone, cả 8 bị chặn.

Sau `e24f73c` chỉ thêm ba lưu ý vào README theo góp ý, cùng file này và backlog. Góp ý thứ tư về HANDOFF làm khi bàn giao. Không đánh giá lại.

## Chưa kiểm chứng
- Bước cài công cụ trên máy trắng thật, vì máy thử đã có sẵn công cụ và Chromium.
- Podman và macOS.
- API đang nối bằng tài khoản `postgres`. Tài khoản `bvl_app` có từ T-001, cùng các bảng.
