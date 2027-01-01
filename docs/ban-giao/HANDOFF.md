# Bản bàn giao

## Mục tiêu hiện tại
Làm T-008: mở và đóng ca, nộp và rút két.

## Trạng thái tác vụ
NM-1 đến NM-8, T-001 đến T-007 và T-023 xong. T-008 `chờ`, làm kế tiếp. T-024 (thử tại quán) `chờ`, làm sau T-008. NM-9 `chặn` cho tới khi chủ dự án đồng ý trả gói 5 USD/tháng. Danh sách ở [backlog](../backlog.md), chi tiết T-024 ở [tac-vu.md](../tac-vu.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `24e5acc`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
- QD-49: phiên quản trị trong cookie mã hóa, đổi PIN hay mật khẩu là phiên cũ hết hiệu lực. Mật khẩu do lệnh `owner` sinh. Việc mã hóa khóa cookie giao cho T-022.

## Kết quả kiểm tra
- T-007: agent `danh-gia` ĐẠT ở `3155ccd`, xem [bằng chứng](../bang-chung/T-007.md).
- `pnpm check` mã thoát 0 ở `3155ccd` trên clone mới, sau đó chỉ đổi `docs/`. CI của PR 39 xanh.

## Rủi ro và điều chưa kiểm chứng
- **`0001_schema.sql` và `Schema.cs` đã chạy trên database dev, không sửa nữa.** Đổi bảng hay quyền thì thêm migration mới.
- **Khóa mã hóa cookie nằm không mã hóa trong database**, nên ai có bản sao database là giả được phiên của chủ. Phải xong ở T-022, trước dữ liệu thật và bản sao lưu đầu tiên (QD-49).
- Lệnh `owner` đổi cả mật khẩu lẫn khóa xác thực mỗi lần chạy. Test đầu cuối chạy lệnh này trên `bvl_e2e`. Mã xác thực dùng một lần, nên test đăng nhập thật lần nữa phải lấy bước lớn hơn, xem `tests/e2e/admin.spec.ts`.
- Đăng nhập quản trị giới hạn 20 lần mỗi phút cho cả máy chủ. Test đăng nhập dùng máy chủ riêng, xem `AdminSessionTests`.
- Góp ý chưa làm từ T-007: bước kiểm lại khi máy đang nối vào hub chưa có test, và hai máy trùng tên thì `pnpm pair` từ chối cả hai.
- `node spikes/nm-3-du-lieu/kiem-tra.mjs` báo hỏng một mục vì tưởng tên cookie (`bvl_device`...) là tên cột. Có từ trước T-007, các mục khác đạt.
- Chủ dự án chưa nhận xét ảnh trang quản trị. Chưa thử trên điện thoại và ứng dụng xác thực thật.
- **Endpoint của Chủ phải ghi vào bảng trong `docs/du-lieu-api.md`** với quyền đúng chữ `Chủ`, thì test `PinNeverOpensOwnerEndpoints` mới canh được.
- Giới hạn 20 lần ghép mỗi phút tính chung mọi máy. Máy phải ghép lại sau 365 ngày.
- Test đầu cuối gắn thẳng cookie máy mẫu qua `tests/e2e/devices.ts`. Đừng thử sai PIN của Lan ở đó, vì test khác đang đăng nhập bằng Lan. `Quầy A` của database dev `bvl` đã được ghép lại, lấy mã mới bằng `pnpm pair`.
- **`content_hash` theo đúng tên và thứ tự trường của `CartItem`, `CartModifier`, `PaymentRequest`.** Đổi là đơn cũ gửi lại thành `ORDER_CONFLICT`. `ContentHashFollowsContract` canh việc này.
- **Đổi API thì `apps/web/openapi.json` phải đổi theo.** Test tự ghi lại file rồi báo hỏng, commit file mới và chạy lại. Xem [kien-truc.md](../kien-truc.md), "Client API của trang web".
- Đẩy commit lớn hơn 1 MB lên GitHub từ máy này từng bị đứt. Chạy được với `git -c http.postBuffer=20000000 push`.
- Test API chạy theo thứ tự đổi theo thư mục build, nên test không được dựa vào dữ liệu test khác để lại.
- **Skill `find-skills`** chủ dự án nhờ cài chưa cài được: công cụ `skills` chặn vì trang skills.sh báo Snyk xếp mức nghiêm trọng (critical). Không dùng `--bypass-audit` khi chủ dự án chưa đồng ý.
- **Hook ngưỡng context** đã nhắc đúng ở 251K và chặn kết thúc lượt ở 315K. Hai điểm nhỏ còn lại ở bằng chứng NM-8.
- Chưa thử: in giấy thật, Chrome trên Windows, mạng của quán, mọi thứ trên Cloudflare thật, macOS, màn hình cảm ứng thật, build image từ `Dockerfile` sau T-001 đến T-007.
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
- Trang TV: chưa thử TV thật. Năm số ba chữ số một hàng khá sát nhau, và số đầu hàng cách mép khoảng 15px.
- Đơn "Đang làm" cũ trong database dev không tự mất. Trước buổi thử phải bấm "Xong đơn" hết trên `/kds`, rồi chờ hơn 10 phút.
- Trình duyệt có sẵn trong TV có thể quá cũ cho trang `/display`. Chưa thử, nên cắm laptop vào TV.
- `WEB_HOST=0.0.0.0` mở trang web cho cả mạng, không mã hóa, và PIN mẫu nằm trong repo công khai. Chỉ bật lúc thử, tắt ngay khi xong.
- Mở `/kds` trên máy bán hàng vẫn thấy đơn, tới khi bấm "Xong đơn" mới báo không phải máy pha chế.

## Bước tiếp theo
1. Làm T-008 theo [đặc tả](../dac-ta.md) (CA-1, CA-2, CA-4), phần ca trong [du-lieu-api.md](../du-lieu-api.md). Dữ liệu mẫu có sẵn một ca đang mở.
2. Sau đó T-024, cần hẹn ngày với chủ dự án.
