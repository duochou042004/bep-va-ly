# Bằng chứng NM-6
- Commit: `8b3f57c39230ac520e834835f27050cb0fd0cf3c`
- Thời điểm: 2026-12-29 12:14, GMT+7
- Đánh giá: ĐẠT (vòng 2)
- Context sau merge: 235.055 token (đo bằng `get_usage`)

## Lệnh và kết quả

Số đo và kết luận của S1 đến S4 nằm ở [nhật ký quyết định](../quyet-dinh.md), mục "Số đo NM-6". Dưới đây là lần agent đánh giá tự chạy lại trên bản clone mới.

| Lệnh | Kết quả |
|---|---|
| `node spikes/nm-6-s1-offline/run.mjs` | 5/5 lần đạt: đủ 200 đơn, trùng 0, pha hai lần 0, bỏ sót 0 |
| `run.mjs 13 old-rule`, `run.mjs 14 new-id` | Đều bị bắt lỗi, mã thoát 1 |
| `node spikes/nm-6-s2-phieu/check.mjs` | Đạt, ảnh trùng ảnh đã commit. Cố ý làm hỏng 5 cách, cả 5 bị bắt |
| `node spikes/nm-6-s3-localhost/run.mjs` | Đạt: 35 phiếu không bị hỏi lại. Bấm Block thì in lỗi mãi, đúng như `van-hanh.md` |
| S4 tại máy: `local.mjs`, `wrangler dev` rồi `measure.mjs ... 0.1` | 20/20 lần khởi động được, tạo đơn p95 16 ms, WebSocket nối lại sau 1,8 giây |
| Ngưỡng 10 ms trong `measure.mjs` | 5 ms đạt, 20 ms và 42,4 ms báo HỎNG |
| `pnpm check` | Mã thoát 0 |
| `gitleaks git --log-opts="62a05bb..HEAD"` | Không có secret |

## Kết luận của agent đánh giá

**Vòng 1, `0761134`: KHÔNG ĐẠT**, 4 lỗi nhỏ, đã sửa ở `7419936`.

**Vòng 2, `8b3f57c`: ĐẠT.** Không có lỗi bắt buộc. Góp ý để NM-9 xem khi dùng lại S4:
- Chốt một ngưỡng tới database: tài liệu ghi "khoảng 10 ms", `measure.mjs` chặn đúng 10. Con số 19 ms trong nhật ký tính lại là 19,9.
- `wrangler dev` còn để lại một image gần 1 GB, README chưa nhắc dọn.
- `local.mjs` chỉ chạy với Podman.
- Phép thử nút Block của S3 chạy bằng `S3_ALLOW="306 217"`, đầu file chưa ghi.

## Chưa kiểm chứng
- Mọi thứ trên Cloudflare thật: chuyển sang NM-9 (QD-39).
- In giấy thật, Chrome trên Windows, mạng của quán.
- Agent chỉ giữ WebSocket 6 phút. Lần giữ đủ 4 giờ do người làm chạy.
