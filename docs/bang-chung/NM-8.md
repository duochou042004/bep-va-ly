# Bằng chứng NM-8
- Commit: chờ
- Thời điểm: chờ
- Đánh giá: chờ
- Context sau merge: chờ ghi

## Lệnh và kết quả

### Phiên B chỉ nhận prompt mà làm xong việc dở
Lần bàn giao thật của NM-6, đối chiếu từ Git, GitHub và file ghi phiên trên máy dev (`~/.claude/projects/`, không đưa lên repo).

| Điều cần chứng minh | Bằng chứng |
|---|---|
| Phiên A để việc dở | Phiên `e407d676` commit `7419936`, tên bắt đầu bằng `wip`, lúc 01:06 ngày 29/12/2026. HANDOFF ở `5370094` ([PR 14](https://github.com/duochou042004/bep-va-ly/pull/14)) ghi "Việc dở: `task/nm-6-thu-rui-ro` tại `7419936`". Phiên A dừng lúc 01:10 |
| Phiên B là phiên mới, chỉ nhận prompt | Phiên `17b3d581` mở lúc 11:54 cùng ngày. Cả phiên có đúng một tin nhắn của người dùng, trùng từng chữ với `PROMPT.md` ở `5370094` (so sau khi gộp khoảng trắng) |
| Phiên B làm xong | `8b3f57c`, `00a167e`, rồi tạo và merge [PR 15](https://github.com/duochou042004/bep-va-ly/pull/15) thành `879fee5` lúc 12:16, hai check xanh |

### Ba lỗi cài sẵn
`scripts/check-docs.test.mjs` clone repo ra thư mục tạm, cài từng lỗi rồi chạy `check-docs.mjs`. Test nằm trong `pnpm check`, nên CI chạy lại mỗi PR.

| Lỗi | Phát hiện |
|---|---|
| Bàn giao ghi commit không tồn tại, hoặc có thật nhưng ngoài lịch sử | `không có trong lịch sử của HEAD` |
| Bàn giao ghi commit cũ, sau đó code còn đổi | `HANDOFF cũ`, chỉ khi chạy `--handoff` |
| Ghi xong mà không có file bằng chứng, hoặc bằng chứng không ĐẠT | `ghi xong nhưng thiếu`, `chưa có kết luận ĐẠT` |
| Prompt 4.000 ký tự | `phải dưới 4000`. 3.999 ký tự thì đạt |

### Sửa hook ngưỡng context
- Lỗi còn lại của NM-7: định dạng đổi giữa phiên thì nay báo không đo được, không lùi về số cũ.
- Lỗi mới thấy khi mở phiên này: file ghi phiên có 55 dòng trước phản hồi đầu tiên, vượt mốc 50, nên hook báo nhầm. Nâng mốc lên 200.
- Hai test tương ứng hỏng khi chạy với bản hook cũ.

## Kết luận của agent đánh giá
Chờ.

## Chưa kiểm chứng
- Hook chặn kết thúc lượt trên ứng dụng desktop ở 300K thật.
- Hai phiên chạy trên hai máy khác nhau: lần NM-6 là cùng một máy.
