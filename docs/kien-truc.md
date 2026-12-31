# Kiến trúc

> Bảng, endpoint và mã lỗi ở [du-lieu-api.md](du-lieu-api.md). File này nói các phần ghép với nhau thế nào và vì sao.

## Thành phần

```
Máy bán hàng                                   Máy chủ
┌─────────────────────────────┐
│ Trang POS ── IndexedDB      │   /api, /hubs   ┌───────────────┐
│   │  (menu, giỏ, hàng đợi)  ├────────────────→│ ASP.NET Core  │──→ PostgreSQL 18
│   └─ localhost ─→ Chương    │                 │ (một instance)│
│      trình in ─→ Máy in, két│                 └───────▲───────┘
└─────────────────────────────┘                         │ /api, /hubs
KDS (tablet), Gọi số (TV), Quản trị (điện thoại) ───────┘
```

| Thành phần | Chịu trách nhiệm | Không làm |
|---|---|---|
| Trang POS | Giỏ hàng, cấp mã đơn và số gọi, hàng đợi offline, ra lệnh in | Quyết định giá cuối cùng |
| KDS, Gọi số | Hiện đơn từ server, bấm xong món | Giữ dữ liệu, tự cấp số. Ngoại lệ: KDS nhớ lần bấm "Không có phiếu" lúc mất mạng |
| Quản trị | Menu, báo cáo, thiết bị, nhân viên | Bán hàng, hoàn tiền |
| Service worker | Giữ file của trang để tải lại được khi mất mạng | Gửi đơn, gọi chương trình in |
| Chương trình in | Nhận lệnh từ trang POS, in, mở két | Gọi server, giữ đơn |
| API | Giá, quyền, trạng thái, tiền, nhật ký | Phụ thuộc API riêng của Cloudflare |
| PostgreSQL | Nguồn đúng duy nhất cho đơn đã đồng bộ. Chặn trùng và chặn dữ liệu sai bằng ràng buộc | – |

## Module

Mỗi bảng có một module sở hữu. Module khác gọi qua interface, không đọc thẳng bảng.

| Module | Bảng sở hữu | Module khác được gọi | Gọi tới |
|---|---|---|---|
| `Identity` | `tenants`, `stores`, `devices`, `staff`, `audit_logs`, `data_protection_keys` | Phiên hiện tại, cấu hình quán, ngày kinh doanh, danh sách nhân viên, ghi nhật ký | – |
| `Catalog` | `categories`, `products`, `variants`, `modifier_groups`, `modifiers`, `product_modifier_groups` | Đọc menu, tính giá và kiểm tra một giỏ hàng | `Identity` |
| `Payments` | `payments`, `refunds` | Ghi khoản thu, ghi khoản hoàn, tổng tiền mặt theo ca | `Identity` |
| `Shifts` | `shifts`, `cash_movements` | Đọc ca đang mở, ghi nhận ca có thêm khoản tiền | `Payments`, `Identity` |
| `Orders` (gồm KDS và gọi số) | `orders`, `order_items`, `order_item_modifiers` | – | `Catalog`, `Payments`, `Shifts`, `Identity` |
| `Reports` | – | – | Ngoại lệ: đọc thẳng mọi bảng, không ghi |

- Không có vòng gọi. `Orders` điều phối việc bán và hoàn, nên endpoint hoàn tiền nằm ở `Orders`.
- Các module dùng chung một `DbContext` trong một yêu cầu, nên đơn, tiền, ca và nhật ký nằm trong **một transaction**.
- `Reports` đọc thẳng vì báo cáo là phép cộng trên nhiều bảng. Đi qua interface chỉ thêm code mà không bảo vệ được gì.
- `Invoicing` để tới giai đoạn 2.

## Trạng thái đơn

| Từ | Sang | Ai |
|---|---|---|
| (mới, đã trả tiền) | Đang làm | POS |
| (mới, đã trả tiền, đã in phiếu offline) | Hoàn tất | Đồng bộ đơn offline (QD-20) |
| Đang làm | Sẵn sàng | KDS |
| Đang làm | Hoàn tất | Đồng bộ lại đơn server đã nhận mà POS đã in phiếu offline (OF-2b) |
| Sẵn sàng | Đang làm | KDS hoàn tác |
| Sẵn sàng | Hoàn tất | Tự động theo giờ |
| Đang làm, Sẵn sàng | Đã hủy | Người có quyền, kèm lý do và hoàn tiền |

- Mọi chuyển không có trong bảng bị từ chối. Trạng thái tiền: Chưa trả → Đã trả → Đã hoàn.
- **"Được pha theo KDS"** (`confirmed_at`) là một dấu trên đơn "Đang làm", không phải trạng thái mới. Chưa có dấu thì KDS hiện thẻ mờ và server từ chối bấm xong món. Lý do ở mục "Mất phản hồi mà đã in phiếu".
- Việc chạy nền trong API chuyển "Sẵn sàng" thành "Hoàn tất" mỗi 30 giây. Container vừa khởi động lại thì chạy ngay một lượt.
- "Chờ thanh toán" chỉ cần từ giai đoạn 3. Giai đoạn 1 giữ giỏ hàng trên máy POS và tạo đơn khi đã nhận tiền.

## Luồng một đơn, từ lúc chạm tới hoàn tất

```mermaid
sequenceDiagram
    participant POS
    participant API
    participant DB as PostgreSQL
    participant KDS as KDS và Gọi số
    POS->>POS: Chạm món, giỏ lưu IndexedDB
    POS->>POS: Chạm thu tiền, ghi hàng đợi "sending", mở két nếu tiền mặt
    POS->>API: POST /api/orders
    API->>DB: Đơn, món, khoản tiền, ca, nhật ký (một transaction)
    API-->>KDS: changed "orders"
    KDS->>API: GET /api/orders/active (thẻ mờ, "Đang làm")
    API-->>POS: 201, đơn đã lưu
    POS->>POS: In phiếu thường ngay, không chờ xác nhận
    POS->>API: PUT /api/orders/{id}/confirmation
    API-->>KDS: changed "orders" (thẻ sáng, được pha)
    KDS->>API: Bấm xong món cuối
    API->>DB: Đơn "Sẵn sàng"
    API-->>KDS: changed "orders" (số sang "Mời lấy")
    API->>DB: Sau 10 phút: "Hoàn tất"
    API-->>KDS: changed "orders" (số biến mất)
```

- Trên màn hình POS, bán xong là chuyển ngay sang đơn kế tiếp, không chờ bước nào sau lúc chạm thu tiền. Riêng tiền mặt có mạng: server báo lỗi rõ ràng thì POS đưa lại giỏ cũ để sửa.
- VietQR có thêm một bước trước: `POST /api/orders/check` khi hiện mã QR. Chạm "Đã nhận tiền" mới là lúc bắt đầu luồng trên.
- In hỏng không ảnh hưởng đơn, vì đơn đã lưu và KDS đã có. POS báo lỗi in và cho in lại.

## Server nhận đơn

`POST /api/orders` làm theo đúng thứ tự này:

1. Tìm đơn theo `id`. **Đã có:** khác `content_hash` thì `ORDER_CONFLICT`. Giống thì trả đơn đang có, và nếu `ticketPrinted` thì khóa dòng đơn, ghi `offline_ticket_at`, đơn "Đang làm" thành "Hoàn tất" (OF-2b).
2. **Chưa có:** mở transaction, tăng `shifts.version` với điều kiện `closed_at is null`. Câu lệnh này vừa kiểm ca vừa khóa ca, nên đóng ca và thu tiền không chen vào nhau.
3. Không tăng được vì ca đã đóng: kiểm chặt thì `SHIFT_CLOSED`, tiền đã nhận thì gắn `shift_closed` và làm tiếp.
4. `Catalog` tính giá, kiểm món và tùy chọn: kiểm chặt thì trả lỗi, tiền đã nhận thì gắn dấu.
5. Thêm đơn. Trùng khóa chính nghĩa là yêu cầu y hệt vừa chen vào: hủy transaction, quay lại bước 1. Trùng số gọi: kiểm chặt thì `CALL_NUMBER_TAKEN`, tiền đã nhận thì quay về savepoint, thêm lại với `call_number_duplicate`.
6. Thêm món, khoản tiền, nhật ký giảm giá. Commit, rồi mới gửi sự kiện.

- **Trước khi trả lỗi ở bước 2 đến 5, tìm lại đơn theo `id`.** Yêu cầu y hệt có thể vừa lưu xong, rồi ca đóng hay giá đổi. Báo lỗi lúc đó thì POS đưa lại giỏ và thu tiền lần hai.
- Đơn mới có `ticketPrinted` vào thẳng "Hoàn tất". Đơn mới khác là "Đang làm".
- Đơn **mới** có `soldOffline: false` đòi `staffId` trùng người đang đăng nhập. Kiểm sau bước 1, để người khác đăng nhập vẫn gửi lại được đơn đã lưu. Đơn `soldOffline: true` chỉ cần cookie thiết bị và `staffId` thuộc tenant, vì lúc gửi lại có thể đã đổi người hoặc hết phiên.
- **Thứ tự khóa:** đơn trước, ca sau. Bước 5 không ngược thứ tự này, vì đơn vừa thêm chưa ai khác thấy.
- **Hoàn tiền** cùng kiểu: khóa dòng đơn, đã hoàn thì trả khoản hoàn đang có, chưa thì tăng `version` của ca **đang mở**, thêm khoản hoàn, đổi trạng thái đơn, ghi nhật ký.

## Dữ liệu trên máy bán hàng

IndexedDB, xin trình duyệt giữ lâu dài (`navigator.storage.persist()`). Ghi xong IndexedDB rồi mới đổi màn hình hoặc gọi mạng.

| Kho | Giữ gì |
|---|---|
| `state` | Kết quả `GET /api/pos/state` lần cuối: thiết bị, quán, người đang đăng nhập, menu, ca đang mở. Thêm độ lệch giờ với server |
| `cart` | Giỏ đang bán, `id` đơn, số gọi đã cấp cho giỏ đó và ngày kinh doanh của số. Dòng món chỉ giữ mã, tên và giá lấy từ menu |
| `counter` | Ngày kinh doanh và số gọi lớn nhất đã cấp. Lấy số lớn hơn giữa kho này và server |
| `outbox` | Đơn đã thu tiền mà chưa xong việc với server, và các lần mở két chưa gửi |

Mỗi đơn trong `outbox` ở một trong năm bước:

| Bước | Nghĩa | Đi tiếp |
|---|---|---|
| `sending` | Đã ghi, đang gửi | Có phản hồi → `confirming`. Lỗi rõ ràng → đơn tiền mặt thì bỏ khỏi hàng đợi, đưa lại giỏ, còn VietQR thì `failed` vì tiền đã nhận. Mất phản hồi → `printing` |
| `printing` | Đã quyết định pha theo phiếu, đang in. **Chưa gửi lại** | Chương trình in báo thành công, hoặc nhân viên bấm "Đã báo pha chế" → `queued` với `ticketPrinted: true`. Nhân viên bấm "Chờ KDS" → `queued` với `ticketPrinted: false` |
| `queued` | Chờ gửi lại, `soldOffline: true` | Có phản hồi → xong, hoặc `confirming` nếu `ticketPrinted: false`. Lỗi rõ ràng → `failed` |
| `confirming` | Server đã có đơn, chờ gửi xác nhận cho KDS | Gửi được → xong. Mất phản hồi, 5xx, 401, 429 → gửi lại. Lỗi rõ ràng khác → xong, vì đơn đã nằm trên server |
| `failed` | Server báo lỗi, hiện trên POS cho người xem | Bấm gửi lại → `queued` |

- **Trước T-011** chưa có phiếu offline, nên: mất phản hồi thì đơn ở lại `sending`, màn hình khóa bán và cho **Gửi lại**, mở lại trang thì tự gửi lại đúng đơn đó với `soldOffline: false`. Gửi lại mà gặp 401 thì vẫn là chưa rõ: POS đòi đăng nhập hoặc ghép máy, xong thì tự gửi lại. Biết đang mất mạng thì khóa luôn nút thu tiền. Chạm món trong lúc đơn trước đang gửi thì chờ có kết quả mới vào giỏ mới, đơn đó hỏng thì bỏ những lần chạm này.
- **Tải lại trang** (OF-1b): đơn đang `sending` gửi lại ngay với `soldOffline: true`, vì tiền đã thu nên server không được từ chối. Quá 3 giây không có phản hồi thì cũng sang `printing`. Đơn đang `printing` thì hỏi nhân viên phiếu đã ra chưa, vì máy không tự biết được.
- **Sau khi tải lại, POS luôn hỏi "Quầy pha đã làm A07 chưa?" trước khi in phiếu dải đen**, dù đơn mới thu bao lâu, vì phiếu có thể ra sau mốc 10 giây và quầy pha đã bấm "Không có phiếu" (QD-37). Đã làm → `queued` với `ticketPrinted: true`, không in. Chưa làm thì nhân viên báo quầy pha chờ phiếu, rồi mới in.
- **Gửi lại** lần lượt theo giờ bán, từ trang POS, khi có mạng lại và mỗi 15 giây. Đơn lỗi không chặn đơn sau.
- **Đơn chưa đồng bộ** (CA-3a) là `sending`, `printing`, `queued` và `failed`.
- 401 và 429 khi gửi lại không phải lỗi của đơn: đơn ở nguyên `queued`, POS báo cần đăng ký lại máy hoặc chờ.
- Phiếu in ở bước `printing` có **dải đen "MẤT MẠNG, PHA THEO PHIẾU NÀY"**, để phân biệt với phiếu thường.

## Mất phản hồi mà đã in phiếu

**Tình huống:** server lưu đơn A07 và KDS đã nhận tin. Phản hồi bị mất, sau 3 giây POS in phiếu. Quầy pha có cả thẻ A07 trên KDS lẫn phiếu A07, và POS chưa báo được cho server.

**Không thể** để hai bên chắc chắn cùng biết khi mạng đứt giữa chừng. Nên server không đoán. Nó coi đơn là "chưa rõ" cho tới khi POS xác nhận đã nhận được phản hồi, và khi chưa rõ thì **phiếu giấy thắng**.

| Lúc | KDS hiện thẻ A07 | Quầy pha |
|---|---|---|
| Đơn vừa lưu, POS chưa xác nhận | Mờ, "Chờ máy bán hàng" | Chưa pha |
| POS xác nhận (thường dưới 1 giây) | Sáng, bấm xong được | Pha theo KDS |
| 10 giây sau khi lưu vẫn chưa xác nhận | Chuyển sang khung "KIỂM PHIẾU": "Có phiếu dải đen A07 thì pha theo phiếu", và nút **Không có phiếu, pha theo KDS** | Có phiếu: pha theo phiếu, không bấm gì. Không có: bấm nút, thẻ sáng lên |
| POS gửi lại kèm `ticketPrinted` | Thẻ biến mất, đơn "Hoàn tất" | – |

10 giây là 3 giây chờ của POS cộng thời gian in, nên lúc thẻ cho bấm nút thì phiếu đã ra.

Màn hình gọi số vẫn hiện A07 ở "Đang làm" cho tới khi đồng bộ. Món pha theo phiếu dải đen thì gọi khách bằng miệng, như mọi đơn bán lúc mất mạng.

**Vì sao không pha hai lần:** với mỗi đơn, POS chỉ đi một trong hai đường, và ghi vào IndexedDB **trước khi** làm:
- Nhận phản hồi trong 3 giây: gửi xác nhận, **không bao giờ** in phiếu dải đen.
- Hết 3 giây: chuyển `printing`, in phiếu dải đen, **không bao giờ** gửi xác nhận cho đơn đã in. Phản hồi tới muộn bị bỏ qua, và lần gửi lại mang `ticketPrinted`.

**Vì sao không bỏ sót đơn:**

| Hỏng ở đâu | Kết quả |
|---|---|
| Yêu cầu không tới server | Có phiếu dải đen. Đồng bộ sau vào thẳng "Hoàn tất" |
| Phản hồi bị mất | Có phiếu dải đen, thẻ KDS không được pha |
| Cả quán mất mạng ngay sau khi POS nhận phản hồi | POS đã in phiếu thường, không có dải đen, nên quầy pha vẫn biết đơn. Nút "Không có phiếu" làm thẻ sáng ngay trên KDS dù mất mạng, có mạng lại thì KDS gửi xác nhận. Lần bấm lưu trong `localStorage` nên còn sau khi tải lại trang. Bấm xong món thì vẫn phải chờ có mạng |
| Lời xác nhận bị mất | Không có phiếu dải đen. POS tự gửi lại, hoặc quầy pha bấm "Không có phiếu" |
| POS tắt đột ngột sau khi gửi | Không có phiếu, quầy pha bấm nút. Mở lại, POS gửi lại, nhận đơn đang có rồi xác nhận |
| Hết giờ chờ và máy in cũng hỏng | POS hiện nội dung phiếu trên màn hình. Nhân viên chọn "Đã báo pha chế" hoặc "Chờ KDS" |
| Yêu cầu đầu tới server sau yêu cầu gửi lại | Đơn đã "Hoàn tất", server trả đơn đang có và không đổi gì (BH-7b) |

**Rủi ro còn lại:** phiếu ra trễ hơn 10 giây, ví dụ kẹt giấy, và quầy pha đã bấm "Không có phiếu". POS giảm bớt bằng cách hỏi server trước khi in lại: gọi được và `confirmed_by` là `kds` thì không in nữa. Không gọi được thì chỉ còn số gọi giống nhau để người nhận ra. Đơn rơi vào ca này có cả `confirmed_by = 'kds'` và `offline_ticket_at`, nên đếm được. Con số này có thể thiếu: quầy pha bấm nút lúc mất mạng mà `ticketPrinted` tới server trước thì `confirmed_by` để trống.

Xác nhận nhiều lần là vô hại: chỉ lần đầu trên đơn "Đang làm" được ghi, các lần sau và đơn ở trạng thái khác trả `200` mà không đổi gì.

**Phương án đã loại** ở QD-30.

## Các trường hợp khó đối chiếu với mô hình

| Mã | Mô hình xử lý thế nào |
|---|---|
| BH-7e | Chỉ mục duy nhất `ux_orders_call_number` chỉ bỏ qua đơn đã gắn `call_number_duplicate`, nên đơn giữ số đầu tiên không bị ghi đè. Trùng chỉ xảy ra khi máy mất IndexedDB hoặc hai máy từng dùng chung chữ cái. `GET /api/pos/state` trả số lớn nhất đã dùng để máy bị xóa dữ liệu đếm tiếp. VietQR kiểm số ở `POST /api/orders/check`. Số bị máy khác lấy sau lúc kiểm thì đơn vẫn được nhận và gắn dấu, vì tiền đã vào |
| BH-8d | `POST /api/orders/check` kiểm chặt món, giá, tùy chọn, số gọi và ca, không lưu gì. Sau đó `POST /api/orders` với `vietqr` luôn theo kiểu "tiền đã nhận". Server không cần nhớ lần kiểm: đơn bỏ qua bước kiểm vẫn bị so giá và gắn dấu |
| HT-2c | `refunds` có `shift_id` và `business_date` riêng, server lấy theo ca đang mở và giờ lúc hoàn. Ca cũ không bị sửa vì bước tăng `version` nhắm vào ca đang mở |
| CA-2e | POS gửi `version` đã thấy. Server khóa dòng ca, `version` khác thì `SHIFT_CHANGED`. Dùng `version` thay vì so số tiền, vì thu 50.000 rồi rút 50.000 cho ra cùng số phải có |
| CA-3b | `payments.shift_id` là ca lúc bán. Ca đã đóng nên `version` không tăng và các cột chốt không đổi. Báo cáo ca cộng riêng đơn có dấu `shift_closed` |
| OF-1b | Năm thứ phải còn nguyên nằm ở kho `state`, `cart`, `counter`, `outbox`. File của trang do service worker giữ |

## Realtime

SignalR chỉ báo "có thay đổi" (QD-08). Màn hình tự tải lại, hỏi lại mỗi 15 giây và ngay sau khi nối lại, để phòng mất tin. Danh sách sự kiện ở [du-lieu-api.md](du-lieu-api.md).

## Phiên bản ghim

Số phiên bản nằm trong file của repo, không chép lại ở đây: `global.json`, các file `.csproj`, `package.json`, `compose.yaml`, `Dockerfile`, `.github/workflows/ci.yml` và file khóa đi kèm. Bảng này chỉ giữ lý do.

| Thành phần | Lý do |
|---|---|
| .NET 10 | .NET 11 đã ra, nhưng brief chốt .NET 10 và bản này hỗ trợ tới 14/11/2028 |
| PostgreSQL 18, TypeScript 6 | QD-10 |
| SignalR client 10 | Khớp với server, không lên 11 trước server |
| Sinh client API: `@hey-api/openapi-ts` | `openapi-typescript` chỉ nhận TypeScript 5. Gói này chưa tới 1.0 nên ghim chính xác |

## Client API của trang web

API → `apps/web/openapi.json` (có trong Git) → `apps/web/src/api/` (không có trong Git, sinh lại mỗi lần `dev`, `types`, `build`).

Đổi API thì chạy `pnpm check`: test `CommittedDocumentMatchesApi` ghi lại `openapi.json` rồi báo hỏng. Commit file mới và chạy lại. API trả JSON số là số, không nhận số viết trong ngoặc kép.

## Kiểm tra tự động

`pnpm check` chạy lần lượt các lệnh `check:*` trong `package.json`, hỏng ở đâu dừng ở đó. CI (`.github/workflows/ci.yml`) chạy đúng lệnh này cho mọi PR, kèm quét secret.

| Loại test | Kiểm tra điều gì | Nằm ở |
|---|---|---|
| API | Endpoint thật với PostgreSQL thật (QD-09), trên một database tạo mới cho mỗi lượt | `tests/BepVaLy.Api.Tests` |
| Logic trang web | Hàm thuần, không cần trình duyệt | `*.test.ts` cạnh code trong `apps/web` |
| Script | Hook ngưỡng context (QD-40), và `check-docs.mjs` bắt được lỗi cài sẵn | `scripts/*.test.mjs` |
| Đầu cuối | Trang, API, database và SignalR ghép lại, trên Chromium. Database `bvl_e2e` | `tests/e2e` |
