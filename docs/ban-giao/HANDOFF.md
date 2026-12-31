# Bản bàn giao

## Mục tiêu hiện tại
Làm T-007: đăng nhập quản trị hai lớp, trang thiết bị và nhân viên.

## Trạng thái tác vụ
NM-1 đến NM-8, T-001 đến T-006 và T-023 xong. T-007 `chờ`, làm kế tiếp, rồi T-008. T-024 (thử tại quán) `chờ`, làm sau T-008. NM-9 `chặn` cho tới khi chủ dự án đồng ý trả gói 5 USD/tháng. Danh sách ở [backlog](../backlog.md), chi tiết T-024 ở [tac-vu.md](../tac-vu.md).

## Nhánh và commit
- Nhánh: `develop`
- Việc dở: không có
- Commit công việc: `cb9592e`

## Chưa commit, chưa push, chưa merge
Không có. `main` mới chỉ có commit khởi tạo, chưa phát hành bản nào.

## Quyết định mới
- QD-48: phiên PIN nằm trong cookie mã hóa, gắn với thiết bị, 12 giờ. PIN không mở được endpoint của Chủ. QD-42 hết hiệu lực.

## Kết quả kiểm tra
- T-006: agent `danh-gia` ĐẠT ở vòng 1, xem [bằng chứng](../bang-chung/T-006.md).
- `pnpm check` mã thoát 0 ở `beb8ef8` trên clone mới, sau đó chỉ đổi `docs/`. CI của PR 37 xanh.

## Rủi ro và điều chưa kiểm chứng
- **`0001_schema.sql` và `Schema.cs` đã chạy trên database dev, không sửa nữa.** Đổi bảng hay quyền thì thêm migration mới.
- **T-007 nhận ba việc từ T-006:** máy bị thu hồi khi đang mở phải thôi nhận tin từ hub. Đổi PIN thì phiên cũ của người đó phải hết hiệu lực, hiện vẫn còn tới 12 giờ. Sửa câu báo `FORBIDDEN` trong `apps/web/src/pos/store.ts`, vì trái với câu "Đừng thu lại từ đầu" ngay dưới.
- **Endpoint của Chủ phải ghi vào bảng trong `docs/du-lieu-api.md`** với quyền đúng chữ `Chủ`, thì test `PinNeverOpensOwnerEndpoints` mới canh được.
- **Chưa có lệnh tạo quán, thiết bị và tài khoản chủ đầu tiên.** Lệnh `pair` chỉ lấy mã cho máy đã có tên.
- Khóa mã hóa cookie nằm không mã hóa trong `data_protection_keys`. T-007 định dùng chung khóa này cho `totp_secret`, nên ai có bản sao database là đọc được cả hai. Cần cân nhắc khi làm.
- Giới hạn 20 lần ghép mỗi phút tính chung mọi máy. Máy phải ghép lại sau 365 ngày.
- Test đầu cuối gắn thẳng cookie máy mẫu qua `tests/e2e/devices.ts`. Đừng thử sai PIN của Lan ở đó, vì test khác đang đăng nhập bằng Lan. `Quầy A` của database dev `bvl` đã được ghép lại, lấy mã mới bằng `pnpm pair`.
- **`content_hash` theo đúng tên và thứ tự trường của `CartItem`, `CartModifier`, `PaymentRequest`.** Đổi là đơn cũ gửi lại thành `ORDER_CONFLICT`. `ContentHashFollowsContract` canh việc này.
- **Đổi API thì `apps/web/openapi.json` phải đổi theo.** Test tự ghi lại file rồi báo hỏng, commit file mới và chạy lại. Xem [kien-truc.md](../kien-truc.md), "Client API của trang web".
- Đẩy commit lớn hơn 1 MB lên GitHub từ máy này từng bị đứt. Chạy được với `git -c http.postBuffer=20000000 push`.
- Test API chạy theo thứ tự đổi theo thư mục build, nên test không được dựa vào dữ liệu test khác để lại.
- **Skill `find-skills`** chủ dự án nhờ cài chưa cài được: công cụ `skills` chặn vì trang skills.sh báo Snyk xếp mức nghiêm trọng (critical). Không dùng `--bypass-audit` khi chủ dự án chưa đồng ý.
- **Hook ngưỡng context** đã nhắc đúng ở 251K và chặn kết thúc lượt ở 315K. Hai điểm nhỏ còn lại ở bằng chứng NM-8.
- Chưa thử: in giấy thật, Chrome trên Windows, mạng của quán, mọi thứ trên Cloudflare thật, macOS, màn hình cảm ứng thật, build image từ `Dockerfile` sau T-001 đến T-006.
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
1. Làm T-007 theo [đặc tả](../dac-ta.md) (TK-1, TK-2, TK-3), QD-32, QD-48, và các rủi ro về T-007 ở trên.
2. Sau đó theo thứ tự trong backlog. T-024 cần hẹn ngày với chủ dự án.
