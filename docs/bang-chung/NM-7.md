# Bằng chứng NM-7
- Commit: `a7611c505dd178631821aa537eca2b5c3c019c87`
- Thời điểm: 2026-12-29 12:27, GMT+7
- Đánh giá: ĐẠT (vòng 2)
- Context sau merge: 265.255 token (đo bằng `get_usage`)

## Lệnh và kết quả

| Kiểm tra | Kết quả |
|---|---|
| `node --test scripts/*.test.mjs` | 6/6 đạt. Ba test hỏng khi chạy với bản hook trước khi sửa |
| `claude -p` 2.1.358, 260K và 310K giả lập | Model nhận được lời nhắc. `Stop` chặn một lần ở mỗi mốc rồi cho dừng |
| Phiên thật trên ứng dụng desktop | Hook tự nhắc ở 253K. `get_usage` báo 212.450, cách tính của hook ra 212.416 |
| Dựng thử phần rủi ro của T-001 | Migration SQL chạy lại không đổi gì, EF không báo lệch mô hình, lọc đúng tenant, `bvl_app` không xóa được đơn |
| `node spikes/nm-3-du-lieu/kiem-tra.mjs` | Đạt |
| `pnpm check` | Mã thoát 0 |

## Kết luận của agent đánh giá

**Vòng 1, `c4d5827`: KHÔNG ĐẠT**, 3 lỗi, đã sửa ở `a7611c5`: hook không chặn lại khi bàn giao đạt rồi hỏng trong cùng mốc 50K, `Stop` nuốt mất lời báo "không đo được", và buổi thử T-005 không giữ được cookie qua HTTP.

**Vòng 2, `a7611c5`: ĐẠT.** Không có lỗi bắt buộc. Góp ý chưa làm:
- Định dạng file ghi phiên đổi **giữa một phiên** thì hook lùi về số cũ thay vì báo. `readTokens` nên trả `NaN` ngay khi gặp.
- `van-hanh.md` dùng `dotnet ef migrations bundle`, T-001 làm lệnh `-- migrate`. T-022 chọn một cách.

## Chưa kiểm chứng
- `Stop` chặn trên ứng dụng desktop ở 300K thật.
- Lời nhắc giữa lượt có thể trễ một lần gọi công cụ, vì Claude Code ghi file phiên sau.
- T-001 chưa dựng trọn. T-002 đến T-005 mới đối chiếu trên tài liệu.
