# Bếp & Ly

Hệ thống bán hàng cho một quán cà phê nhỏ (hộ kinh doanh, chưa mở). Khách order tại quầy, lấy món khi số được gọi.
**Không phải** phần mềm nhà hàng có sơ đồ bàn, SaaS, ERP hay CRM.

## Ngôn ngữ
- Talk to the owner in **English**, including the next-session prompt.
- Tài liệu và giao diện: tiếng Việt. Tên trong code: tiếng Anh, theo bảng thuật ngữ trong `docs/dac-ta.md`.

## Bắt đầu phiên
Dùng skill `nhan-viec`. Thực tế trong repo khác bản bàn giao thì tin thực tế và báo lại.

## Luôn áp dụng
1. Tính năng phải có mã yêu cầu (`docs/dac-ta.md`) hoặc mã quyết định (`docs/quyet-dinh.md`). Không có mã thì không làm.
2. Mọi tác vụ theo vòng trong `docs/quy-trinh.md`. Agent `danh-gia` phải kết luận ĐẠT trước khi merge.
3. Nhánh tác vụ tách từ `develop`, PR vào `develop`, tự merge khi đạt. `main` chỉ để phát hành, hỏi chủ dự án trước.
4. Tự quyết và làm tiếp, trừ danh sách "Khi nào phải dừng để hỏi" trong `docs/quy-trinh.md`.
5. Repo công khai: không commit secret, email cá nhân, số tài khoản, dữ liệu khách.
6. Không báo xong khi chưa chạy kiểm tra. Chưa chạy thì ghi "chưa kiểm chứng".
7. Chọn cách gọn nhất. Không thêm microservice, hàng đợi, Redis, Kubernetes nếu chưa có số đo.
8. Tra tài liệu chính thức trước khi chọn phiên bản hay cú pháp. Ghim phiên bản.
9. Tiền là số nguyên đồng. Server tính lại giá. Đơn đã trả tiền không xóa, không sửa.
10. Mỗi thông tin chỉ nằm ở một file, nơi khác trỏ tới.
11. Docker hay Podman: máy có cái nào dùng cái đó.

## Đọc khi cần
| Việc | File |
|---|---|
| Yêu cầu, thuật ngữ | `docs/dac-ta.md` |
| Chi tiết T-024, quy tắc chung cho tác vụ | `docs/tac-vu.md` |
| Màn hình, chuẩn giao diện | `docs/man-hinh.md` |
| Trạng thái đơn, offline, realtime | `docs/kien-truc.md` |
| Bảng, quy ước API | `docs/du-lieu-api.md` |
| Git, bàn giao, ngưỡng context | `docs/quy-trinh.md` |
| Bảo mật, thử nghiệm, rủi ro | `docs/van-hanh.md` |
| Tài liệu gốc của chủ dự án, không sửa | `docs/nguon/` |

## Lệnh
- `sh scripts/setup-clone.sh`: chuẩn bị bản clone mới.
- `pnpm dev`: chạy ứng dụng. `pnpm check`: mọi kiểm tra, phải đạt trước khi merge. Cách cài ở `README.md`.
- `node scripts/check-docs.mjs`: kiểm tra tài liệu, backlog, bằng chứng, prompt. Thêm `--handoff` khi bàn giao.
- `sh scripts/sync-gitlab.sh`: đẩy `main`, `develop` và tag sang GitLab.
