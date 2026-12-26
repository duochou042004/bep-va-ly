# Dữ liệu và quy ước API

> Bản nền từ thiết kế đã duyệt. NM-3 bổ sung cột, kiểu, chỉ mục và bảng đối chiếu yêu cầu.

| Nhóm | Bảng và ràng buộc chính |
|---|---|
| Tổ chức | `tenants` (mốc thuế), `stores` (múi giờ, giờ chốt, ngưỡng, tài khoản nhận tiền), `devices` (chữ cái số gọi), `staff` |
| Menu | `categories`, `products`, `variants`, `modifier_groups`, `modifiers`, `product_modifier_groups` |
| Bán hàng | `orders`: duy nhất theo (`store_id`, `business_date`, `call_number`), trừ đơn offline bị đánh dấu trùng số (BH-7e). `order_items` lưu tên, giá và giờ làm xong. `order_item_modifiers` |
| Tiền | `payments`, `refunds` (duy nhất theo khoản tiền), `shifts` (một ca mở mỗi quán), `cash_movements` |
| Hệ thống | `audit_logs` (chỉ thêm), `data_protection_keys` |

- `bank_transactions` và `invoices` để tới giai đoạn 2.
- **Tách quán:** khóa ngoại gồm cả `tenant_id`, nên database tự chặn tham chiếu chéo. EF Core tự lọc truy vấn, và có test quét mọi bảng để không bảng nào thiếu bộ lọc.
- **API:** đường dẫn tiếng Anh số nhiều, lỗi theo `ProblemDetails` kèm `code`, phân trang bằng con trỏ, mã do client tạo làm khóa chống trùng.
- **Dữ liệu mẫu:** 1 quán, 2 nhân viên, khoảng 20 món, 5 nhóm tùy chọn, có tên cố tình dài.

