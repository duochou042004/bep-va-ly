# Bằng chứng NM-2
- Commit: ec3639a
- Thời điểm: 2026-12-27 00:14 (+07:00)
- Đánh giá: ĐẠT (vòng 2)
- Context sau merge: 235.633 token (đo bằng `get_usage`)

## Lệnh và kết quả
| Lệnh | Kết quả |
|---|---|
| `node scripts/check-docs.mjs` | ĐẠT: 38 yêu cầu, 29 tác vụ. 10/10 mục giai đoạn 1 truy được |
| Lệnh tự kiểm bản phác, ghi ở [man-hinh.md](../man-hinh.md) | 28 đạt, 0 hỏng. Đơn điển hình 5 chạm |
| Chụp ba màn hình bằng Chrome | [Có đơn](NM-2/co-don.png), [đang tải](NM-2/dang-tai.png), [lỗi](NM-2/loi.png), [trống](NM-2/trong.png), [mất mạng](NM-2/mat-mang.png) |
| Chủ dự án xem bản phác, 27/12/2026 | Đồng ý luồng thao tác (QD-28). Nhận xét phần nhìn còn thô (QD-29) |

## Kết luận của agent đánh giá
- **Vòng 1, `3b0a076`: KHÔNG ĐẠT.** Chưa có sự đồng ý của chủ dự án, BH-7b ngược OF-2b, BH-7e thiếu đơn offline, bản phác ghi sai cách trả tiền khi đổi lúc đang gửi, lệnh tự kiểm chép sai.
- **Vòng 2, `ec3639a`: ĐẠT.** Yêu cầu sửa thêm quy tắc tiêu chí con vì T-002, T-008, T-014 không thể đạt trọn, và góp ý về số gọi của đơn VietQR.

Sau `ec3639a` chỉ sửa hai điểm đó trong đặc tả và backlog, cùng file này. Không đánh giá lại.

## Chưa kiểm chứng
- Cỡ chữ và ô chạm trên thiết bị thật, vì chưa mua máy. Mới thử trên Chrome.
- Các tiêu chí cần server thật. Tác vụ T-xxx tương ứng sẽ kiểm chứng.
- Font Be Vietnam Pro chưa có trong repo, bản phác dùng font thay thế.
