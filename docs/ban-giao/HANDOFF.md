# Bản bàn giao

## Mục tiêu hiện tại
Merge phần nhìn mới (T-023) khi chủ dự án quyết xong, rồi làm T-005 và đem ra quán dùng thử.

## Trạng thái tác vụ
NM-1 đến NM-8, T-001 đến T-004 xong. T-023 làm xong phần code, chủ dự án đã duyệt ảnh, nhưng agent `danh-gia` chưa kết luận ĐẠT nên **chưa merge**. NM-9 `chặn` cho tới khi chủ dự án đồng ý trả gói 5 USD/tháng. Danh sách ở [backlog](../backlog.md), chi tiết T-005 ở [tac-vu.md](../tac-vu.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: `task/t-023-phan-nhin` tại `e47d334`
- Commit công việc: `bee3f2a`

## Chưa commit, chưa push, chưa merge
`task/t-023-phan-nhin` đã push, đang mở ở [PR 27](https://github.com/duochou042004/bep-va-ly/pull/27), chưa merge. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
- Chủ dự án chọn hướng "Kệ ly" với KDS mỗi đơn một hàng, rồi duyệt ảnh màn hình thật, ngày 30/12/2026. Ghi trong mã 45 của bảng quyết định trên nhánh T-023, vào `develop` khi merge.

## Kết quả kiểm tra
- T-004: ĐẠT ở vòng 4, xem [bằng chứng](../bang-chung/T-004.md).
- T-023: `pnpm check` mã thoát 0 ở `a67bd65`, sau đó chỉ đổi `docs/`. CI của PR 27 xanh ở `a67bd65`. Agent `danh-gia` KHÔNG ĐẠT cả ba vòng. Vòng 2 và 3 không thấy lỗi code, chỉ còn câu trong `man-hinh.md` về số đơn KDS thấy trọn. Câu đó đã sửa ở `e47d334`, chưa ai đánh giá lại. Chi tiết ở `docs/bang-chung/T-023.md` trên nhánh.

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
- Sau lúc chủ dự án duyệt ảnh, T-023 có vài đổi nhỏ, liệt kê ở bằng chứng T-023.
- Đơn "Sẵn sàng" và "Đang làm" cũ còn nằm trong `GET /api/orders/active` tới khi T-005 tự hoàn tất, nên database dev và `bvl_e2e` sẽ dồn đơn.
- Mở `/kds` trên máy bán hàng vẫn thấy đơn, tới khi bấm "Xong đơn" mới báo không phải máy pha chế.

## Bước tiếp theo
1. Hỏi chủ dự án về T-023: cho thêm một vòng `danh-gia` chỉ xét `a67bd65..e47d334`, hay merge luôn theo ngoại lệ như T-004. Chưa trả lời thì không merge.
2. Được thì cập nhật nhánh với `develop`, ghi kết luận vào bằng chứng, đổi backlog thành `xong`, merge PR 27, đồng bộ GitLab.
3. Làm T-005 theo [tac-vu.md](../tac-vu.md). Trang TV dùng phần nhìn mới. Buổi thử cần chủ dự án, nên làm xong phần máy thì dừng và hẹn.
