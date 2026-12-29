# Chi tiết tác vụ T-001 đến T-005

> Chỉ ghi điều tài liệu khác chưa nói: ranh giới, thứ tự làm, cách kiểm tra. Tiêu chí nghiệm thu ở [đặc tả](dac-ta.md), bảng và API ở [du-lieu-api.md](du-lieu-api.md), luồng xử lý ở [kien-truc.md](kien-truc.md).
> Tác vụ xong thì xóa mục của nó ở đây. Bằng chứng nằm ở `bang-chung/`.

**Áp dụng cho cả năm tác vụ:**
- Trước T-006 chưa có ghép thiết bị và PIN. Danh tính lấy theo QD-42.
- Gặp phần thuộc tác vụ sau thì server từ chối bằng `VALIDATION_FAILED`, không làm nửa vời: `vietqr` (T-015), `soldOffline` và `ticketPrinted` (T-011), giảm giá khác 0 (T-010).
- Test ghi dữ liệu chỉ chạy trên database riêng do T-001 dựng, không đụng database dev `bvl`.

## T-001: Bảng menu, dữ liệu mẫu, API đọc menu

**Kết quả:** clone mới chạy `pnpm dev`, mở `/api/dev/devices/dev-pos-a` rồi `/api/menu` thì thấy menu mẫu.

**Làm theo thứ tự:**
1. **Migration** (QD-41): chuyển nguyên các khối SQL trong `du-lieu-api.md` sang `src/BepVaLy.Api/Data/Migrations/0001_schema.sql`, nhúng vào assembly. Chỉ sửa một chỗ: `create role bvl_app` phải bỏ qua khi vai trò đã có, vì vai trò dùng chung cho mọi database trên máy chủ. Trong `du-lieu-api.md` thay các khối SQL bằng đường dẫn, và cho `spikes/nm-3-du-lieu/kiem-tra.mjs` đọc file mới.
2. **Lệnh:** `dotnet run --project src/BepVaLy.Api -- migrate` và `-- seed`, chạy xong thì thoát. `seed` từ chối khi không phải môi trường `Development`. `pnpm dev` chạy cả hai trước khi mở API. API không tự migrate lúc khởi động (QD-36).
3. **Kết nối:** `migrate` và `seed` dùng tài khoản `postgres`. API dùng cùng chuỗi kết nối, thêm `Options=-c role=bvl_app`, nên dev và test cũng bị chặn quyền như chạy thật.
4. **Dữ liệu mẫu:** "Bộ nền" trong `du-lieu-api.md`, id cố định, `on conflict do nothing`. `pin_hash` ghi `!` (không khớp PIN nào), T-006 đặt PIN mẫu. Ca đang mở do Lan mở trên POS `A`, tiền đầu ca 500.000.
5. **Danh tính** (QD-42), nằm trong module `Identity`: đọc cookie `bvl_device`, băm SHA-256, tìm `devices.token_hash` chưa bị thu hồi. Không có thì `401 DEVICE_NOT_REGISTERED`. Cookie có `Secure` ở mọi môi trường trừ `Development`.
6. **Thực thể EF** chỉ cho bảng tác vụ này đọc: `Device`, `Category`, `Product`, `Variant`, `ModifierGroup`, `Modifier`, `ProductModifierGroup`. Tên cột đổi bằng `JsonNamingPolicy.SnakeCaseLower`, không thêm thư viện. Bộ lọc theo tenant đặt ở `AppDbContext`, trừ lúc tìm thiết bị theo cookie, vì khi đó chưa biết tenant.
7. **`GET /api/menu`** trong module `Catalog`, dạng trả về ở `du-lieu-api.md`, mục "Menu".
8. **Test:** `tests/BepVaLy.Api.Tests` tạo một database tên ngẫu nhiên, migrate, seed, xong thì xóa. Test đầu cuối dùng database `bvl_e2e`, khai trong `playwright.config.ts`.

**Test phải có:**

| Mã | Kiểm tra |
|---|---|
| BH-1 | Menu trả đúng `minSelect`, `maxSelect`. "Làm nóng" bắt buộc và không có tùy chọn mặc định |
| – | Có Trà vải với `soldOut: true`. Không có Cold brew, size, tùy chọn hay nhóm đã ẩn. Đúng thứ tự `position` |
| CH-1 | Thiết bị của tenant B chỉ thấy menu của B |
| CH-1 | Mọi thực thể có `TenantId` đều có bộ lọc: quét mô hình EF, thiếu thì hỏng |
| – | Mọi thực thể đọc được một dòng từ database thật, để bắt tên cột sai |
| HT-3 | Kết nối của API chạy `delete from orders` thì bị PostgreSQL từ chối |
| – | Không có cookie, cookie lạ, thiết bị đã thu hồi: đều `401 DEVICE_NOT_REGISTERED` |
| – | `seed` chạy hai lần không đổi số dòng. `seed` ở `Production` thoát khác 0 và không ghi gì. `/api/dev/...` ở `Production` trả `404` |
| QD-42 | Cookie do `/api/dev/devices/{mã}` đặt có `HttpOnly`, `SameSite=Strict`, không có `Secure` |

**Không làm:** trang web hiện menu (T-003), sửa menu (T-012), `GET /api/pos/state` (T-003), sự kiện `changed` (T-004).

## T-002: API tạo đơn tiền mặt, chống trùng

**Kết quả:** `POST /api/orders` kiểu "kiểm chặt" và `PUT /api/orders/{id}/confirmation` chạy đúng `kien-truc.md`, mục "Server nhận đơn".

**Làm rõ:**
- Người bán là nhân viên mẫu theo QD-42. `staffId` khác người đó thì `403 FORBIDDEN`.
- `content_hash`: SHA-256 của JSON UTF-8 do server ghi lại từ dữ liệu đã đọc, trường và dòng theo đúng thứ tự trong hợp đồng. Không băm thẳng thân yêu cầu, vì khoảng trắng hay thứ tự trường khác nhau không phải là đơn khác.
- Gộp lượt hỏi database, vì S4 cho thấy mỗi lượt đều tốn (nhật ký quyết định, "Số đo NM-6"). Ghi số lượt của một đơn vào bằng chứng.
- `cashTendered` nhỏ hơn `total` thì `VALIDATION_FAILED`.
- Id món, size, tùy chọn hoặc ca của tenant khác thì `404 NOT_FOUND`.

**Test phải có:**

| Mã | Kiểm tra |
|---|---|
| BH-7 | 10 yêu cầu giống hệt cùng lúc: 1 lần `201`, 9 lần `200`, một đơn, một khoản tiền |
| BH-7b, BH-7c, BH-7d, BH-7e | Như đặc tả. BH-7e chỉ phần đơn online |
| BH-2 | Giá trong yêu cầu lệch thì `PRICE_CHANGED` kèm giá mới, không lưu gì |
| BH-8c | Món tạm hết hoặc ẩn thì `ITEM_SOLD_OUT`, không lưu gì |
| BH-1 | Thiếu nhóm bắt buộc, vượt số tối đa: `ITEM_OPTIONS_INVALID` |
| BH-5 | Tiền thối đúng |
| – | Ca đã đóng: `SHIFT_CLOSED`. Đóng ca chen giữa lúc bán không để lại đơn ngoài ca |
| QD-03 | Bán lúc 03:59 và 04:00 rơi vào hai ngày kinh doanh khác nhau |
| QD-30 | Xác nhận hai lần chỉ ghi lần đầu |
| CH-1 | Xem hoặc xác nhận đơn của tenant khác: `404` |

**Không làm:** gửi sự kiện realtime (T-004), đơn offline (T-011), nhật ký giảm giá (T-010).

## T-003: Màn hình POS: chọn món, thu tiền mặt

**Kết quả:** trang `/pos` bán được đơn 5 chạm trong `man-hinh.md` với API thật.

**Làm rõ:**
- Thêm `GET /api/pos/state`, dạng trả về ở `du-lieu-api.md`, mục "Trạng thái máy bán hàng".
- Cài công cụ sinh client API (`kien-truc.md`, "Phiên bản ghim"), vì đây là nơi đầu tiên trang web gọi API nghiệp vụ.
- IndexedDB có kho `cart`, `counter`, `outbox`. `outbox` mới có bước `sending` và `confirming`. Kho `state` và ba bước còn lại để T-011.
- Quá 3 giây không có phản hồi: giữ nguyên đơn, báo "Chưa rõ đơn A08 đã lưu chưa" kèm nút **Gửi lại**. Gửi lại dùng đúng `id` và nội dung cũ. Tải lại trang cũng vậy. Chưa bán được đơn kế tiếp cho tới khi rõ, vì chưa có phiếu offline.
- Phần nhìn làm theo `man-hinh.md`, mục "Làm phần nhìn cho giao diện thật". **Gửi ảnh cho chủ dự án xem**, đây là lần đầu có giao diện thật.
- Bảng tùy chọn hiện đúng tên trong dữ liệu ("Ít đường"). Bản vẽ trong `man-hinh.md` viết tắt.
- Các nút Báo hết món, Đơn hôm nay, Đóng ca, Giảm giá, VietQR chưa hiện, vì chưa làm.

**Test phải có:** đầu cuối cho luồng 5 chạm, chạm đúp nút thu tiền (BH-7a), mất phản hồi rồi gửi lại chỉ có một đơn, nhóm bắt buộc chưa chọn thì khóa nút thu tiền (BH-1), ghi chú 200 ký tự và tên 60 ký tự không tràn (BH-3). Hàm thuần cho tính tổng, tiền thối, cấp số gọi qua `A99` sang `A100` và sang ngày mới. Ảnh bốn trạng thái ở hai kích thước POS.

## T-004: KDS và realtime

**Kết quả:** đơn bán ở `/pos` hiện trên `/kds` trong 2 giây, bấm xong được.

**Làm rõ:**
- Thêm `GET /api/orders/active` (dạng trả về ở `du-lieu-api.md`, mục "Đơn đang làm"), `PUT .../items/{itemId}/done`, `PUT .../ready`.
- Hub `/hubs/store` đòi cookie thiết bị, tự vào nhóm của quán, gửi `changed` sau khi commit. Bỏ tin thử `test`, sửa `SystemStatus` và test đầu cuối đang dùng nó.
- Thẻ mờ, khung "KIỂM PHIẾU" sau 10 giây, nút "Không có phiếu" và việc nhớ lần bấm lúc mất mạng: theo `kien-truc.md`, mục "Mất phản hồi mà đã in phiếu". Tính 10 giây theo giờ server, không theo giờ tablet.
- Thẻ hiện số phút đã chờ. Tô vàng và đỏ để T-016.

**Test phải có:** KD-1 đo thời gian từ lúc bán tới lúc hiện, KD-3 gồm hoàn tác chỉ bỏ những món xong đúng lúc `ready_at`, `ORDER_NOT_CONFIRMED`, `INVALID_TRANSITION`, hai KDS cùng bấm một món, mất tin SignalR thì vẫn đúng sau lần hỏi lại 15 giây, quán khác không nhận được sự kiện (CH-1).

## T-005: Gọi số, tự hoàn tất, thử tại quán

**Kết quả:** trang `/display` cho TV, đơn "Sẵn sàng" tự "Hoàn tất", và một buổi thử có ghi lại.

**Làm rõ:**
- Trang dùng lại `GET /api/orders/active` và hub của T-004.
- Việc chạy nền chuyển trạng thái bằng một câu `update` có điều kiện thời gian, nên chạy trùng cũng vô hại. Lấy giờ của database.
- **Thử tại quán khi chưa có deploy** (T-022 chờ NM-9): một laptop chạy ứng dụng và mở `/pos` ở `127.0.0.1`, tablet và TV mở `/kds` và `/display` qua `http://<IP laptop>`. POS phải nằm trên laptop, vì qua HTTP trình duyệt tắt `crypto.randomUUID` và service worker. `/kds` và `/display` không được dùng hai thứ đó. Chỉ mở cổng trang web ra mạng nội bộ, API và database vẫn ở `127.0.0.1`. Ghi cách chạy vào `README.md`. Chỉ dùng dữ liệu mẫu, không nhận tiền thật, vì chưa có đăng nhập.

**Test phải có:** GS-1 gồm khớp KDS trong 2 giây và tự hoàn tất đúng số phút cấu hình, GS-2 gồm hub đứt và quá 30 giây không tải lại được, API khởi động lại thì chạy ngay một lượt.

**Buổi thử:** chủ dự án bán 10 đơn mẫu, một người pha, một người nhìn TV. Ghi lại số chạm mỗi đơn, chỗ bấm nhầm, chữ đọc được từ xa không, thời gian đơn lên KDS. **Cần chủ dự án tham gia**, nên phần máy làm xong thì báo và hẹn.
