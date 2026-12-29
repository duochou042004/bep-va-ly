# Bản bàn giao

## Mục tiêu hiện tại
Làm lại phần nhìn (T-023), rồi làm T-005 và đem ra quán dùng thử.

## Trạng thái tác vụ
NM-1 đến NM-8, T-001 đến T-003 xong. T-004 đã merge theo ngoại lệ, còn thiếu một vòng đánh giá đạt. NM-9 `chặn` cho tới khi chủ dự án đồng ý trả gói 5 USD/tháng. Danh sách ở [backlog](../backlog.md), chi tiết T-023 và T-005 ở [tac-vu.md](../tac-vu.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `7bc7525`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
- QD-44: làm lại phần nhìn `/pos` và `/kds` trước T-005.

## Kết quả kiểm tra
- T-004: agent `danh-gia` KHÔNG ĐẠT cả ba vòng, lỗi đã sửa hết, xem [bằng chứng](../bang-chung/T-004.md).
- Mọi `check:*` mã thoát 0 tại máy, CI xanh.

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
- **T-004 merge khi chưa có vòng đánh giá ĐẠT.** Vòng 3 không đạt vì test lúc đạt lúc hỏng. Đã sửa, chủ dự án quyết merge không làm vòng 4. Vì vậy backlog còn ghi `đang làm`, và `check-docs.mjs` sẽ từ chối `xong` khi bằng chứng chưa ghi ĐẠT.
- **Test lúc đạt lúc hỏng chỉ lộ khi chạy lặp cả bộ**, không lộ khi chạy riêng từng test. Sau khi thu tiền hoặc khi thẻ KDS đổi chỗ, màn hình bỏ qua lần chạm trong 0,5 giây, nên test phải chờ. Test đo vị trí thẻ thì dùng `onlyCounterB`. `kds.spec.ts` bán ở quầy B, `pos.spec.ts` ở quầy A, chạy lặp phải có `--workers=1`.
- Đơn "Sẵn sàng" và "Đang làm" cũ còn nằm trong `GET /api/orders/active` tới khi T-005 tự hoàn tất, nên database dev và `bvl_e2e` sẽ dồn đơn.
- Mở `/kds` trên máy bán hàng vẫn thấy đơn, tới khi bấm "Xong đơn" mới báo không phải máy pha chế.

## Bước tiếp theo
1. Gọi agent `danh-gia` cho T-004, chỉ xét `01925ae..5c0d5d3` và chạy lặp cả bộ test. Đạt thì sửa dòng "Đánh giá" trong bằng chứng và đổi backlog thành `xong`, kèm trong PR của T-023.
2. Làm T-023 theo [tac-vu.md](../tac-vu.md). Dừng chờ chủ dự án chọn hướng sau bước 1 của tác vụ đó.
