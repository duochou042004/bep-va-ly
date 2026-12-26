# Bếp & Ly — Project Brief

> Tài liệu tổng hợp về dự án hệ thống POS / quản lý vận hành cho quán cafe & F&B nhỏ.
> Mục đích: nguồn thông tin chính xác để AI agent lên kế hoạch xây dựng.
> Cập nhật lần cuối: 26/12/2026 (bản 3)
>
> Quy ước: **[Chốt]** là chủ dự án đã quyết. **[Đề xuất]** là lựa chọn được gợi ý, có thể đổi nếu có lý do tốt hơn.

---

## 1. Tóm tắt dự án

**Tên dự án:** Bếp & Ly
**Loại hình:** Hệ thống POS + vận hành cho quán cafe / F&B nhỏ, có kiosk để khách tự order tại quầy và web để đặt trước từ xa.
**Người dùng:** Chủ quán, nhân viên (thu ngân, pha chế), và khách hàng (qua kiosk và web).
**Quy mô:** Làm cho một quán đầu tiên, đứng tên **hộ kinh doanh**, chưa mở. Nếu thành công sẽ mở rộng, nên dữ liệu phải sẵn sàng cho nhiều quán ngay từ đầu, còn tính năng thì chưa cần.

**Đặc điểm quan trọng:**
- Ưu tiên **đơn giản, nhanh, dễ dùng, chi phí thấp**.
- Mô hình phục vụ: khách order tại quầy → tự chọn chỗ ngồi hoặc mang đi → ra lấy khi số của mình hiện trên màn hình.
- **Không** quản lý bàn (không sơ đồ bàn, không tách/gộp, không gán chỗ).
- **Không** có QR để mở menu. QR trong hệ thống này chỉ dùng để **thanh toán**.
- Có thể mở rộng từ cafe sang đồ ăn nhẹ mà không phải viết lại.

---

## 2. Bối cảnh

### 2.1. Ba kênh nhận đơn

| Kênh | Ai thao tác | Thanh toán | Dùng khi |
|------|-------------|------------|----------|
| **Quầy** (`counter`) | Nhân viên | Tiền mặt, VietQR | Khách trả tiền mặt, cần hỗ trợ |
| **Kiosk** (`kiosk`) | Khách, trên màn hình cảm ứng tại quầy | VietQR ngay trên màn hình, hoặc chọn "Trả tiền tại quầy" | Khách tự order tại quán |
| **Web** (`web`) | Khách, từ xa | VietQR | Đặt trước, đến lấy |

Cả ba dùng chung menu, chung cách tính giá và đổ vào **một hàng đợi pha chế duy nhất**.

### 2.2. Tính năng quan trọng của POS cafe nhỏ
- Chọn tùy chọn món nhanh: size, loại sữa, topping, độ ngọt, đá.
- Màn hình pha chế (KDS) thay hoặc bổ sung phiếu giấy.
- VietQR tự xác nhận tiền vào.
- Báo cáo theo giờ để biết giờ cao điểm.
- Vẫn bán được khi mất mạng (mức độ cụ thể ở mục 6).

### 2.3. Những gì không làm
- QR order tại bàn, quản lý bàn.
- CRM nâng cao, marketing automation.
- App khách hàng riêng.
- Máy rung, SMS, thông báo Zalo. Màn hình gọi số là đủ.
- Giao diện quản lý chuỗi, đăng ký tự phục vụ, gói cước (chỉ xem lại khi có quán thứ hai).

---

## 3. Tên dự án & repository

| Mục | Giá trị |
|-----|---------|
| Tên sản phẩm / UI | Bếp & Ly |
| Tên repo | `bep-va-ly` |

---

## 4. Phạm vi & Roadmap

### Giai đoạn 1 — Bán được hàng mỗi ngày
1. **POS quầy:** chọn món và tùy chọn, tính giá, ghi chú, giảm giá tay (lưu người bấm), thu tiền mặt, hiện VietQR và nhân viên tự xác nhận đã nhận tiền.
2. **Hủy và hoàn tiền sau thanh toán:** bắt buộc nhập lý do, lưu người thao tác.
3. **KDS:** danh sách đơn theo thời gian, làm nổi đơn chờ lâu, bấm xong từng món hoặc cả đơn.
4. **Màn hình gọi số:** một trang web mở trên TV, gồm hai cột "Đang làm" và "Mời lấy".
5. **Menu:** món, danh mục, size, nhóm tùy chọn, bật/tắt tạm hết hàng.
6. **Ca làm việc:** mở ca, đóng ca, đếm tiền két, chênh lệch.
7. **Báo cáo cơ bản:** doanh thu theo ngày và theo ca, món bán chạy, số đơn theo giờ, doanh thu cộng dồn trong năm so với mốc 1 tỷ đồng (mục 9).
8. **In phiếu** pha chế và hóa đơn tạm bằng máy in nhiệt.
9. **Tài khoản:** hai vai trò Chủ và Nhân viên, đăng nhập bằng PIN.
10. **Bán tiền mặt khi mất mạng** (mục 6).

### Giai đoạn 2 — Thanh toán tự động & hóa đơn
- VietQR động theo từng đơn, tự xác nhận khi tiền vào.
- Danh sách giao dịch không khớp đơn để nhân viên xử lý.
- Hóa đơn điện tử qua nhà cung cấp. Có thể lùi lại nếu doanh thu còn xa mốc bắt buộc (mục 9).

### Giai đoạn 3 — Kiosk
- Khách tự order và trả tiền trên màn hình cảm ứng tại quầy.
- Phụ thuộc giai đoạn 2, vì không có nhân viên đứng cạnh để kiểm tra tiền vào.

### Giai đoạn 4 — Web đặt trước
- Menu công khai, chọn giờ lấy, trả trước bằng VietQR, trang theo dõi đơn.
- Quán bật/tắt nhận đơn web khi quá tải.

### Giai đoạn 5 — Khi quán đã chạy ổn
- Kho nguyên liệu nhẹ, công thức món, cảnh báo sắp hết.
- Tích điểm theo số điện thoại.
- Thẻ ngân hàng, tích hợp riêng MoMo hoặc Payoo, nếu khách thật sự cần (mục 7.6).
- In tem dán ly, voucher, trả nhiều phương thức trên một đơn.
- Tách luồng bếp và bar nếu có đồ ăn.

---

## 5. Chi tiết theo module

### 5.1. Menu
- **Size là biến thể của món**, mỗi size có giá riêng. Món không có size vẫn có một biến thể mặc định.
- **Topping, sữa, độ ngọt, đá là tùy chọn (modifier)**, gom theo nhóm. Mỗi nhóm có: bắt buộc hay không, chọn tối thiểu/tối đa, phụ thu từng lựa chọn.
- Một nhóm tùy chọn dùng lại được cho nhiều món. **Không** lồng nhóm trong nhóm.
- Trạng thái món: Đang bán / Tạm hết / Ẩn. "Tạm hết" có hiệu lực ngay trên cả ba kênh.

### 5.2. Đơn hàng
- Trạng thái đơn: `Chờ thanh toán → Đang làm → Sẵn sàng → Hoàn tất`, và `Đã hủy`.
- Trạng thái tiền tách riêng: `Chưa trả / Đã trả / Đã hoàn`.
- Đơn chỉ vào KDS khi đã trả tiền.
- Đơn "Sẵn sàng" tự chuyển "Hoàn tất" sau một số phút cấu hình được, nhân viên không phải bấm.
- Số gọi ngắn, chạy lại mỗi ngày theo từng quán. Mã đơn nội bộ là UUID, không dùng số gọi làm khóa.
- Mỗi dòng đơn **lưu lại tên món, giá và tùy chọn tại thời điểm bán**, để sửa menu không làm sai báo cáo cũ.
- Đơn đã trả tiền không bị xóa hay sửa, chỉ hủy hoặc hoàn.

### 5.3. Kiosk
- Nút to, có ảnh món, không cần đăng nhập.
- Bỏ dở quá thời gian cấu hình thì hỏi lại rồi về màn hình chờ.
- Mã VietQR có thời hạn. Tiền vào sau khi hết hạn phải báo cho nhân viên, không được im lặng bỏ qua.
- Mất mạng thì hiện "Vui lòng order tại quầy".

### 5.4. Báo cáo
- Doanh thu ngày / tuần / tháng / ca, trừ phần đã hoàn.
- Lọc theo kênh và phương thức thanh toán.
- Món bán chạy, số đơn theo giờ.

### 5.5. Người dùng
- **Chủ:** toàn quyền. **Nhân viên:** bán hàng, KDS, mở/đóng ca.
- Ghi nhật ký: hủy đơn, hoàn tiền, giảm giá, sửa giá, mở két.

---

## 6. Yêu cầu phi chức năng

- **Nhanh:** thao tác bán hàng không phải chờ mạng để phản hồi trên màn hình.
- **Mất mạng [Đề xuất]:** chỉ **POS quầy** tiếp tục, chỉ nhận **tiền mặt**, in phiếu cho pha chế, đồng bộ khi có mạng lại. KDS, gọi số, kiosk, web và VietQR tự xác nhận tạm ngưng. Đơn offline có tiền tố số riêng để không trùng.
- **Không tạo trùng:** gửi lại cùng một đơn hoặc nhận lại cùng một thông báo tiền vào không được sinh ra bản ghi thứ hai.
- **Thiết bị:** máy bán hàng (mục 7.5), tablet cho KDS, TV cho gọi số, điện thoại/máy tính cho quản lý.
- **Ngôn ngữ:** tiếng Việt đầy đủ. Kiosk và web chừa sẵn chỗ thêm tiếng Anh.
- **Sao lưu:** hằng ngày, có thử khôi phục.

---

## 7. Kỹ thuật

### 7.1. Stack

| Phần | Lựa chọn | Trạng thái |
|------|----------|------------|
| Frontend | **Astro**, TypeScript, PWA | [Chốt] |
| UI tương tác trong Astro | React, chạy dạng island `client:only` | [Đề xuất] |
| Backend | **.NET 10, C# 14** (ASP.NET Core Minimal API) | [Chốt], kiểu API là [Đề xuất] |
| Database | **PostgreSQL** | [Chốt] |
| Truy cập dữ liệu | EF Core 10 + Npgsql | [Đề xuất] |
| Realtime | SignalR | [Đề xuất] |
| Hạ tầng | **Cloudflare** | [Chốt], chi tiết ở 7.3 |
| Lưu offline trên máy bán | IndexedDB + service worker | [Đề xuất] |
| Hợp đồng API | OpenAPI, sinh client TypeScript tự động | [Đề xuất] |
| Test | xUnit + Testcontainers (PostgreSQL thật), Playwright | [Đề xuất] |

### 7.2. Ghi chú về lựa chọn
- **Astro:** hợp nhất với web đặt trước. POS, KDS và kiosk là màn hình tương tác liên tục, nên Astro chỉ lo khung trang, còn phần lớn code nằm trong React.
- **Astro build tĩnh**, dữ liệu lấy từ API. Không đặt nghiệp vụ hay tính giá cuối cùng ở frontend.
- **Không dùng SQLite, kể cả khi test.** Nó khác PostgreSQL về kiểu dữ liệu và xử lý đồng thời, nên test qua chưa chắc chạy đúng. PostgreSQL bằng Docker ở máy dev là đủ nhẹ.
- **Một backend duy nhất**, chia thư mục theo module. Không microservice.

### 7.3. Deploy

```
Trình duyệt (POS, KDS, kiosk, TV, web)
        │
Cloudflare Worker ── file tĩnh của Astro
        │  /api, /hubs
Cloudflare Container ── ASP.NET Core (.NET 10), khu vực APAC
        │
PostgreSQL managed, đặt ở Singapore
```

- Workers **không** chạy trực tiếp C#, nên backend đóng gói Docker và chạy trên **Cloudflare Containers**.
- Cloudflare không tự vận hành PostgreSQL. Dùng PostgreSQL của **PlanetScale**, tạo và trả tiền được qua tài khoản Cloudflare. Neon hoặc Supabase cũng thay được.
- Ổ đĩa container là tạm thời: không lưu gì quan trọng trong đó. Ảnh món và bản sao lưu để ở R2.
- Container phải giữ chạy trong giờ mở cửa để không bị trễ do khởi động lại. Client SignalR tự kết nối lại và tải lại trạng thái.
- Bắt đầu với **một** instance. Muốn chạy nhiều instance phải thêm backplane cho SignalR.
- **Thử trước khi xây tiếp:** một API nhỏ trên Containers kết nối PostgreSQL và giữ WebSocket, đo độ trễ từ mạng của quán.
- **Phương án dự phòng:** cùng Docker image đó chạy trên một VPS ở Singapore hoặc Việt Nam, nối qua Cloudflare Tunnel. Vì vậy code không phụ thuộc API riêng của Cloudflare.

### 7.4. Đăng nhập [Đề xuất]
- Chủ đăng ký từng thiết bị một lần. **PIN chỉ có tác dụng trên thiết bị đã đăng ký**, vì PIN 4–6 số quá yếu nếu mở ra internet.
- Khóa tạm khi nhập sai nhiều lần.
- Phiên lưu bằng cookie `HttpOnly`, không để JWT trong localStorage.
- Trang quản trị dùng mật khẩu + xác thực hai lớp.

### 7.5. In ấn [Đề xuất]
- Trình duyệt không gửi lệnh ESC/POS thẳng tới máy in LAN, nên cần một **chương trình in nhỏ viết bằng .NET 10** chạy trên máy bán hàng.
- POS gọi chương trình này qua `localhost`, nên khi mất mạng vẫn in được.
- Hệ quả: máy bán hàng nên là **máy tính cảm ứng Windows hoặc Linux**, không phải iPad hay tablet Android. KDS vẫn dùng tablet bình thường.
- **Chưa cần mua thiết bị lúc này.** Phát triển và thử trên trình duyệt của máy tính, thay máy in bằng bản in giả lập. Chỉ mua một máy in để thử khi làm tới phần in.
- Mua máy in 80mm hỗ trợ ESC/POS và **thử in tiếng Việt có dấu** trước khi chốt mẫu. In dạng ảnh nếu font máy không đủ.

### 7.6. Thanh toán & hóa đơn [Đề xuất]
- Bọc sau hai interface `IPaymentProvider` và `IInvoiceProvider`, đổi nhà cung cấp không ảnh hưởng nghiệp vụ.
- **Ban đầu chỉ dùng một mã VietQR.** Khách quét bằng app ngân hàng hoặc MoMo đều được, tiền về một tài khoản ngân hàng của quán. Không bày nhiều mã, không tích hợp từng ví.
- Xác nhận tiền vào: **SePay** trước vì công bố hỗ trợ nhiều ngân hàng, **payOS** dự phòng. Kiểm tra lại phí và ngân hàng hỗ trợ khi làm tới giai đoạn 2.
- Tài khoản nhận tiền: nên mở riêng cho quán, tách khỏi tiền cá nhân, ở ngân hàng mà SePay hỗ trợ.
- MoMo và Payoo dành cho đơn vị bán hàng là dịch vụ riêng, cần đăng ký và đối soát riêng. Chỉ thêm khi cần nhận thẻ hoặc thứ mà VietQR không làm được.
- Webhook phải kiểm tra tính xác thực, chống xử lý trùng, và so đúng số tiền.
- Ghi nhận tiền vào và chuyển trạng thái đơn trong cùng một transaction.

### 7.7. Cấu trúc thư mục [Đề xuất]

```
bep-va-ly/
├─ apps/
│  ├─ web/                 # Astro: /pos /kds /display /kiosk /admin /order
│  └─ edge/                # Worker: phục vụ file tĩnh, chuyển /api và /hubs
├─ src/
│  ├─ BepVaLy.Api/         # ASP.NET Core
│  │  ├─ Catalog/  Orders/  Payments/  Shifts/
│  │  ├─ Invoicing/  Reports/  Identity/
│  │  └─ Data/             # DbContext, migrations
│  └─ BepVaLy.PrintAgent/  # chương trình in tại quán
├─ tests/
├─ compose.yaml            # PostgreSQL cho máy dev
└─ Dockerfile
```

### 7.8. Dữ liệu sơ bộ [Đề xuất]

| Nhóm | Bảng |
|------|------|
| Tổ chức | `tenants`, `stores`, `devices`, `staff` |
| Menu | `categories`, `products`, `variants`, `modifier_groups`, `modifiers`, `product_modifier_groups` |
| Bán hàng | `orders`, `order_items`, `order_item_modifiers` |
| Tiền | `payments`, `refunds`, `bank_transactions`, `shifts`, `cash_movements` |
| Khác | `invoices`, `audit_logs` |

Quy ước:
- Khóa chính UUID v7. Đơn được cấp mã ngay trên máy bán, nên gửi lại không bị trùng.
- Tiền lưu bằng `bigint`, đơn vị đồng. Không dùng số thực.
- Thời gian lưu `timestamptz`. Ngày kinh doanh tính theo múi giờ và giờ chốt ngày của quán.
- Server luôn tính lại giá, không tin giá từ client. Riêng đơn offline giữ giá đã thu và đánh dấu nếu lệch.

### 7.9. Chuẩn bị để mở rộng

**Làm ngay, vì sau này sửa rất tốn công:**
- Hai cấp `tenant` (đơn vị kinh doanh) và `store` (quán). Mở thêm chi nhánh là thêm `store`; bán cho người khác là thêm `tenant`.
- Bảng nghiệp vụ có `tenant_id`, dữ liệu bán hàng có thêm `store_id`. Mọi truy vấn tự lọc theo tenant.
- Cấu hình riêng của quán (tài khoản nhận tiền, hóa đơn, máy in, múi giờ, logo) nằm trong database, không nằm trong code.

**Chưa làm cho tới khi có quán thứ hai:**
- Giao diện chọn quán, báo cáo gộp, giá riêng theo chi nhánh.
- Đăng ký tài khoản, gói cước, thu phí.
- PostgreSQL Row-Level Security: phải có trước khi nhận khách hàng bên ngoài đầu tiên.

---

## 8. Luồng người dùng chính

### 8.1. Bán tại quầy
1. Nhân viên chọn món và tùy chọn.
2. Khách trả tiền mặt hoặc quét VietQR.
3. Hệ thống cấp số, đơn vào KDS, in phiếu nếu cần.
4. Pha chế làm xong, bấm "Sẵn sàng".
5. Số hiện ở cột "Mời lấy" trên TV, khách ra lấy.
6. Đơn tự hoàn tất sau vài phút.

### 8.2. Khách tự order trên kiosk (Giai đoạn 3)
1. Khách chạm màn hình cảm ứng tại quầy, menu hiện ra.
2. Chọn món, size, topping, rồi xem lại đơn.
3. Màn hình hiện mã VietQR đúng số tiền, khách quét bằng app ngân hàng.
4. Tiền vào, hệ thống tự xác nhận, màn hình hiện số order.
5. Đơn vào KDS, tiếp tục như bước 4 của 8.1.

*Trả tiền mặt:* khách chọn "Trả tiền tại quầy", nhận mã tạm. Nhân viên mở đơn đó trên POS và thu tiền, sau đó đơn mới vào KDS.

### 8.3. Đặt trước qua web (Giai đoạn 4)
1. Khách mở web của quán từ bất kỳ đâu, chọn món và giờ lấy.
2. Trả trước bằng VietQR.
3. Đơn vào KDS vào thời điểm phù hợp với giờ lấy.
4. Khách theo dõi trạng thái trên web, đến quầy đọc số để lấy.

---

## 9. Lưu ý khi lên kế hoạch

- **Hóa đơn điện tử:** theo Nghị định 254/2026/NĐ-CP (hiệu lực 1/7/2026), hộ kinh doanh có doanh thu trên 1 tỷ đồng/năm phải dùng. Quán là hộ kinh doanh và chưa mở, nên giữ ở giai đoạn 2.
- **Theo dõi mốc 1 tỷ:** phần mềm cộng dồn doanh thu năm và báo cho chủ khi đạt 70% và 90% mốc, để kịp đăng ký. Mốc và mức cảnh báo là cấu hình, không viết cứng, vì quy định hay đổi.
- Thông tin thuế ở trên lấy từ bài viết tổng hợp, **cần kế toán hoặc cơ quan thuế xác nhận** trước khi mở quán.
- **Thứ tự trong giai đoạn 1:** làm trước một lát cắt mỏng chạy được từ đầu đến cuối (menu cố định → bán tiền mặt → KDS → gọi số), đem ra quán dùng thử, rồi mới thêm phần còn lại.
- **Ba thứ cần thử sớm nhất** vì rủi ro cao: in tiếng Việt, .NET trên Cloudflare Containers, và bán offline rồi đồng bộ.
- Ưu tiên tốc độ bấm đơn và KDS trước mọi thứ.

---

## 10. Câu hỏi còn mở

Không câu nào chặn việc bắt đầu giai đoạn 1.

| Câu hỏi | Cần trả lời trước khi |
|---------|------------------------|
| Mua máy bán hàng, tablet, máy in nào? | Làm phần in ấn |
| Mở tài khoản nhận tiền ở ngân hàng nào? | Làm giai đoạn 2 |
| Doanh thu dự kiến có vượt 1 tỷ đồng/năm? | Mở quán |

---

## 11. Tóm tắt quyết định

| Hạng mục | Quyết định | Trạng thái |
|----------|------------|------------|
| Tên / repo | Bếp & Ly / `bep-va-ly` | Chốt |
| Mô hình phục vụ | Order tại quầy, tự chọn chỗ, gọi bằng số | Chốt |
| Quản lý bàn | Không làm | Chốt |
| QR mở menu tại quán | Không làm, QR chỉ để thanh toán | Chốt |
| Kênh khách tự order | Kiosk tại quầy + web đặt từ xa | Chốt |
| Quy mô | Một quán trước, dữ liệu sẵn sàng cho nhiều quán | Chốt |
| Pháp lý | Hộ kinh doanh | Chốt |
| Frontend | Astro + PWA | Chốt |
| Backend | .NET 10, C# 14 | Chốt |
| Database | PostgreSQL | Chốt |
| Hạ tầng | Cloudflare | Chốt |
| Thứ tự làm | Quầy + KDS → VietQR tự động + hóa đơn → Kiosk → Web → Kho, tích điểm | Đề xuất |
| Nhận tiền | Tiền mặt + một mã VietQR, xác nhận tự động qua SePay từ giai đoạn 2 | Đề xuất |
| Hóa đơn điện tử | Giai đoạn 2, có cảnh báo khi gần mốc 1 tỷ | Đề xuất |
| Mất mạng | Chỉ bán tiền mặt tại quầy | Đề xuất |
| Máy bán hàng | Máy tính cảm ứng Windows/Linux | Đề xuất |
| Các kỹ thuật còn lại | Theo mục 7 | Đề xuất |

---

## 12. Nguồn tham khảo

- Hóa đơn điện tử: [VietBooks](https://vietbooks.vn/blog/ho-kinh-doanh-2026/hoa-don-dien-tu-ho-kinh-doanh-2026/), [Kế toán Á Châu](https://dichvuketoanachau.com/hoa-don-dien-tu-may-tinh-tien-nha-hang-2026/)
- Thanh toán: [MoMo quét được VietQR](https://www.momo.vn/tin-tuc/thong-bao/momo-quet-duoc-moi-vietqr-qr-ngan-hang-thanh-toan-8241), [Tạo QR và webhook SePay](https://developer.sepay.vn/vi/sepay-webhooks/tao-qr-va-form-thanh-toan)
- Cloudflare: [Ngôn ngữ Workers hỗ trợ](https://developers.cloudflare.com/workers/languages/), [Vị trí chạy Containers](https://developers.cloudflare.com/containers/concepts/placement/), [PlanetScale qua Cloudflare](https://developers.cloudflare.com/hyperdrive/planetscale/)
- [Vòng đời .NET](https://dotnet.microsoft.com/platform/support/policy/dotnet-core) (.NET 10 là bản LTS, hỗ trợ tới 11/2028)
