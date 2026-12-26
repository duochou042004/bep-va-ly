# Bằng chứng NM-3
- Commit: fea694f
- Thời điểm: 2026-12-27 00:32 (+07:00)
- Đánh giá: ĐẠT (vòng 2)
- Context sau merge: 233.602 token (đo bằng `get_usage`)

## Lệnh và kết quả
| Lệnh | Kết quả |
|---|---|
| `node scripts/check-docs.mjs` | ĐẠT: 38 yêu cầu, 29 tác vụ |
| `node spikes/nm-3-du-lieu/kiem-tra.mjs` | ĐẠT trên PostgreSQL 18.7. SQL trong tài liệu chạy được. Đủ 38 yêu cầu và 43 tiêu chí con, 19 bảng, 44 endpoint, không cần thêm bảng |
| Cũng lệnh trên, phần đồng thời | Gửi cùng đơn 10 lần: 1 đơn, 1 khoản tiền. Hoàn 5 lần: 1 khoản hoàn |

## Kết luận của agent đánh giá
- **Vòng 1, `daedcc2`: ĐẠT**, 5 góp ý. Đã sửa cả 5, trong đó hai góp ý vá thiết kế mất phản hồi.
- **Vòng 2, `fea694f`: ĐẠT**, 3 góp ý. Agent tự thử thêm: gửi lại kèm phiếu chạy đua với yêu cầu đầu, đóng ca trong lúc bán, và sửa hỏng tài liệu để xem script có báo lỗi.

Sau `fea694f` chỉ làm rõ 3 góp ý đó trong `kien-truc.md`, cùng file này và backlog. Không đánh giá lại.

## Chưa kiểm chứng
- Hành vi thật của POS, KDS, IndexedDB, SignalR, máy in và các mốc 3 giây, 10 giây, vì chưa có code. S1, T-004 và T-011 phải thử.
- Kiểm tra chạy trên hàm SQL mô phỏng, chưa phải API thật.
- QD-30 không loại hẳn việc pha hai lần, xem "Rủi ro còn lại" trong [kien-truc.md](../kien-truc.md).
