# Bản bàn giao

## Mục tiêu hiện tại
Làm lại phần nhìn trang TV, rồi dùng thử tại quán **sáng Chủ nhật 03/01/2027**, rồi đóng T-005.

## Trạng thái tác vụ
NM-1 đến NM-8, T-001 đến T-004 và T-023 xong. T-005 `đang làm`: phần máy đã merge, còn làm lại phần nhìn trang TV và buổi thử. NM-9 `chặn` cho tới khi chủ dự án đồng ý trả gói 5 USD/tháng. Danh sách ở [backlog](../backlog.md), chi tiết T-005 ở [tac-vu.md](../tac-vu.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `ab09e2f`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
- Không có mã quyết định mới. Chủ dự án không duyệt phần nhìn trang TV, chi tiết ở [tac-vu.md](../tac-vu.md). Chủ dự án hẹn buổi thử sáng Chủ nhật 03/01/2027.

## Kết quả kiểm tra
- T-005, phần máy: agent `danh-gia` ĐẠT ở vòng 2, xem [bằng chứng](../bang-chung/T-005.md).
- `pnpm check` mã thoát 0 tại máy ở `f35217b`, sau đó chỉ đổi `docs/`. CI của PR 30 xanh.

## Rủi ro và điều chưa kiểm chứng
- **`0001_schema.sql` và `Schema.cs` đã chạy trên database dev, không sửa nữa.** Đổi bảng hay quyền thì thêm migration mới.
- **Bán hàng chỉ chạy ở `Development`** cho tới T-006, vì người bán đang là Lan cố định (QD-42). Nơi khác `POST /api/orders` trả `SESSION_REQUIRED`.
- **`content_hash` theo đúng tên và thứ tự trường của `CartItem`, `CartModifier`, `PaymentRequest`.** Đổi là đơn cũ gửi lại thành `ORDER_CONFLICT`. `ContentHashFollowsContract` canh việc này.
- **Đổi API thì `apps/web/openapi.json` phải đổi theo.** Test tự ghi lại file rồi báo hỏng, commit file mới và chạy lại. Xem [kien-truc.md](../kien-truc.md), "Client API của trang web".
- Đẩy commit lớn hơn 1 MB lên GitHub từ máy này từng bị đứt. Chạy được với `git -c http.postBuffer=20000000 push`.
- Test API chạy theo thứ tự đổi theo thư mục build, nên test không được dựa vào dữ liệu test khác để lại.
- **T-006 phải tự đặt `Secure`** cho cookie thiết bị và có test ở môi trường khác `Development`, xem bằng chứng T-001.
- **Skill `find-skills`** chủ dự án nhờ cài chưa cài được: công cụ `skills` chặn vì trang skills.sh báo Snyk xếp mức nghiêm trọng (critical). Không dùng `--bypass-audit` khi chủ dự án chưa đồng ý.
- **Hook ngưỡng context** đã nhắc đúng ở 251K và chặn kết thúc lượt ở 315K. Hai điểm nhỏ còn lại ở bằng chứng NM-8.
- Chưa thử: in giấy thật, Chrome trên Windows, mạng của quán, mọi thứ trên Cloudflare thật, macOS, màn hình cảm ứng thật, build image từ `Dockerfile` sau T-001 đến T-004.
- **Không đi theo Git:** `.env` (tạo lại từ `.env.example`), ảnh chụp giao diện (QD-43), đăng nhập `gh` và `glab`, database dev (`pnpm dev` tự tạo bảng và nạp dữ liệu mẫu).
- **CI:** `main` và `develop` bắt buộc check `check` và `gitleaks`. PR sửa `ci.yml` hoặc lệnh `check:*` có thể tự làm check xanh, phải xem kỹ.
- Mục "Chưa kiểm chứng" trong [bằng chứng NM-5](../bang-chung/NM-5.md) và [NM-4](../bang-chung/NM-4.md), và bảng rủi ro trong [van-hanh.md](../van-hanh.md).
- Mục "Điểm brief chưa nói rõ" trong [đặc tả](../dac-ta.md): chủ dự án chưa trả lời riêng từng điểm. Đang dùng cách ghi trong bảng.
- Mọi clone trên một máy dùng chung database dev `bvl` và `bvl_e2e`. Test API thì tạo database riêng mỗi lượt.
- Script `dev` của `apps/web` dùng `--ignore-lock` để Astro không tự chạy nền, đừng bỏ.
- Dừng `pnpm dev` bằng đúng mã tiến trình đã khởi động, không tìm bằng `pgrep -f`, vì có thể trúng ứng dụng Claude.
- Bản sao GitLab đang để riêng tư, chủ dự án chưa nói muốn công khai hay không.
- **Test lúc đạt lúc hỏng chỉ lộ khi chạy lặp cả bộ**, không lộ khi chạy riêng từng test. Sau khi thu tiền hoặc khi thẻ KDS đổi chỗ, màn hình bỏ qua lần chạm trong 0,5 giây, nên test phải chờ. Test đo vị trí thẻ thì dùng `onlyCounterB`. `kds.spec.ts` bán ở quầy B, `pos.spec.ts` ở quầy A, chạy lặp phải có `--workers=1`.
- Hình món của phần nhìn mới nằm trong code, tìm theo tên món. Món mới hay đổi tên thì ra ly trơn, vẫn bán được.
- Sau lúc chủ dự án duyệt ảnh, T-023 có vài đổi nhỏ, liệt kê ở bằng chứng T-023. Đã gửi ảnh, trừ dấu − và + bị khóa và hàng danh mục xuống dòng. Chủ dự án chưa nhận xét riêng các chỗ này.
- Đơn "Đang làm" cũ trong database dev không tự mất. Trước buổi thử phải bấm "Xong đơn" hết trên `/kds`, rồi chờ hơn 10 phút.
- Trình duyệt có sẵn trong TV có thể quá cũ cho trang `/display`. Chưa thử, nên cắm laptop vào TV.
- `WEB_HOST=0.0.0.0` mở trang web cho cả mạng mà chưa có đăng nhập. Chỉ bật lúc thử, tắt ngay khi xong.
- Mở `/kds` trên máy bán hàng vẫn thấy đơn, tới khi bấm "Xong đơn" mới báo không phải máy pha chế.

## Bước tiếp theo
1. Làm lại phần nhìn `/display`: gửi hai, ba hướng cho chủ dự án chọn, sửa, đánh giá, merge trước Chủ nhật.
2. Sáng Chủ nhật 03/01/2027: giúp chủ dự án chạy buổi thử theo `README.md`, mục "Dùng thử tại quán", và [tac-vu.md](../tac-vu.md).
3. Ghi kết quả vào [bằng chứng T-005](../bang-chung/T-005.md), đổi T-005 thành `xong`, xóa mục T-005 trong `tac-vu.md`.
4. Theo kết quả buổi thử mà quyết việc kế tiếp. Theo backlog là T-006.
