# Kiến trúc

> Bản nền từ thiết kế đã duyệt. NM-3 bổ sung sơ đồ luồng dữ liệu của một đơn.

```
POS (có hàng đợi offline) ─┐
KDS, TV, Quản trị ─────────┼─ /api, /hubs ─→ ASP.NET Core ─→ PostgreSQL 18
POS ─ localhost ─→ Chương trình in ─→ Máy in
```
Module: `Catalog`, `Orders` (gồm KDS và gọi số), `Payments`, `Shifts`, `Reports`, `Identity`. Module gọi nhau qua interface, không đọc thẳng bảng của nhau. `Invoicing` để tới giai đoạn 2.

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
- "Chờ thanh toán" chỉ cần từ giai đoạn 3. Giai đoạn 1 giữ giỏ hàng trên máy POS và tạo đơn khi đã nhận tiền.

## Bán offline và chống trùng
1. POS tạo mã UUID v7 và số gọi, ghi vào IndexedDB **trước**, rồi mới gửi.
2. Đơn và khoản tiền đi trong một yêu cầu, một transaction.
3. Gửi lại cùng mã thì server trả đơn đã có. Cùng mã nhưng khác nội dung thì báo lỗi.
4. Quá 3 giây không có phản hồi thì coi là offline: in phiếu, xếp hàng, tự gửi lại.
5. Số gọi do máy cấp nên phiếu giấy và KDS luôn cùng số, kể cả khi server đã nhận đơn mà phản hồi bị mất.
6. Server không từ chối đơn offline đã thu tiền, hay đơn khách đã chuyển khoản (QD-26). Đơn có vấn đề thì đánh dấu để xem lại.

## Realtime

 SignalR chỉ báo "có thay đổi", màn hình tự tải lại dữ liệu, và hỏi lại mỗi 15 giây để phòng mất tin.

## Phiên bản ghim

Tra ngày 26/12/2026 từ kho gói chính thức. Khi có file khóa phiên bản trong repo (NM-4) thì file đó là nguồn đúng.

| Thành phần | Ghim | Lý do |
|---|---|---|
| .NET / EF Core / Npgsql EF | 10.0.405 / 10.0.16 / 10.0.4 | .NET 11 đã ra, nhưng brief chốt .NET 10 và bản này hỗ trợ tới 14/11/2028 |
| PostgreSQL | **18.7** | Bản 19 mới là preview trên PlanetScale |
| Astro / React | 7.5.3 / 19.3.1 | |
| TypeScript | **6.0.3**, không dùng 7.1.2 | `@astrojs/check` chưa hỗ trợ TypeScript 7 |
| SignalR client | 10.0.11 | Khớp với server |
| Sinh client API | `@hey-api/openapi-ts` 0.99.0 | `openapi-typescript` chỉ nhận TypeScript 5. Gói này chưa tới 1.0 nên ghim chính xác |
| Test | xunit.v3 4.0.4, Playwright 1.66.1 | |
