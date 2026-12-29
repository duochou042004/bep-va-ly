# Màn hình và chuẩn giao diện

> Bản bấm thử: mở [spikes/phac-nm-2/index.html](../spikes/phac-nm-2/index.html) bằng trình duyệt, không cần cài gì. Chủ dự án đã đồng ý luồng thao tác (QD-28). Bản phác dùng một lần, không chép sang code sản phẩm, và không phải mẫu về phần nhìn.
> Tự kiểm: `google-chrome --headless --virtual-time-budget=90000 --dump-dom "file://$PWD/spikes/phac-nm-2/index.html#tu-kiem" | grep -E "ĐẠT|HỎNG|TỔNG"`, mong đợi `0 hỏng`.

## POS quầy

Bố cục (ngang)
```
┌ Cà phê │ Trà │ Đá xay │ Bánh ─────────┬─ ĐƠN A08 ───────────┐
│ ┌─────────┐ ┌─────────┐ ┌─────────┐   │ Cà phê sữa đá  M    │
│ │Cà phê   │ │Bạc xỉu  │ │Cà phê   │   │   Ít đường   [-]1[+]│
│ │sữa đá   │ │     32k │ │đen  25k │   │ Bạc xỉu  M   [-]1[+]│
│ │     29k │ └─────────┘ └─────────┘   │                     │
│ └─────────┘ ┌─ TẠM HẾT ┐              │ Giảm giá   Tổng 61k │
├─ Tùy chọn: Cà phê sữa đá ─────────────┤                     │
│ Size [M] L   Đường [Ít] Vừa Nhiều     │ ┌─────────────────┐ │
│ Đá  Ít [Vừa]  +Trân châu 5k   Ghi chú │ │ THU TIỀN    61k │ │
└ Có mạng    Ca của Lan    [Báo hết món] [Đơn hôm nay] [Đóng ca] ┘
```
**Luồng điển hình, 5 chạm:** Cà phê sữa đá → Ít đường → Bạc xỉu → Thu tiền → Đủ tiền.
- Chạm món là thêm ngay với lựa chọn mặc định.
- Bảng tùy chọn nằm cạnh, không che menu và không cần đóng.
- Chạm tờ tiền khách đưa là thu luôn. Số tiền thối hiện to ở khung đơn cho tới khi chạm món của đơn kế tiếp, không có nút "Đơn mới".
- Dòng đơn và phiếu chỉ ghi tùy chọn khác mặc định.

**Luồng ít gặp hơn** (điều kiện ở [đặc tả](dac-ta.md), mục "Trường hợp khó"):

| Việc | Các bước chạm |
|---|---|
| Trả VietQR | Thu tiền → VietQR → Đã nhận tiền |
| Hủy hoặc hoàn | Đơn hôm nay → đơn → lý do → (đơn VietQR: chọn cách hoàn) → Hủy đơn và hoàn |
| Báo hết món | Báo hết món → chạm món → Xong. Chạm lần nữa để bán lại |
| Đóng ca | Đóng ca → gõ số đếm được → ghi lý do nếu lệch → Đóng ca |
| Mất mạng | Bán tiếp như thường, thu tiền mặt. Thanh dưới báo số đơn chờ đồng bộ |

Bản phác chưa vẽ: nộp/rút két, đăng nhập PIN, in phiếu.

## KDS

Tablet ngang
```
┌ A05  11 phút ┐ ┌ A07   6 phút ┐ ┌ A08   1 phút ┐
│ ĐỎ           │ │ VÀNG         │ │              │
│ 2 Trà đào L  │ │ ☑ Bạc xỉu M  │ │ 1 Cà phê sữa │
│   Ít đá      │ │ ☐ Cà phê đen │ │   Ít đường   │
│ [ XONG ĐƠN ] │ │ [ XONG ĐƠN ] │ │ [ XONG ĐƠN ] │
└──────────────┘ └──────────────┘ └──────────────┘
  Vừa xong: A04  [Hoàn tác]
```
Đơn máy bán hàng chưa xác nhận (QD-30) có thêm hai dạng thẻ. Các đơn khác không bị đẩy chỗ.
```
┌ A09   0 phút ┐ ┌ KIỂM PHIẾU  A06 ─────────────┐
│ (mờ)         │ │ Có phiếu dải đen A06:        │
│ Chờ máy      │ │ pha theo phiếu, không bấm gì │
│ bán hàng     │ │ [Không có phiếu, pha theo KDS]│
└──────────────┘ └──────────────────────────────┘
```

- Hai dạng này nằm nguyên chỗ và nguyên cỡ của thẻ thường, chỉ đổi nội dung.
- Chạm món là đánh dấu xong, chạm lần nữa là bỏ dấu. "Vừa xong" giữ ba đơn gần nhất.
- Có thẻ rời đi thì các thẻ sau dồn chỗ, nên màn hình bỏ qua lần chạm trong 0,5 giây sau đó.
- Nút "Xong đơn" chỉ có viền màu nhấn, vì mỗi thẻ có một nút.

## Màn hình gọi số

TV
```
┌──── ĐANG LÀM ────┬────── MỜI LẤY ──────┐
│  A05  A07  A08   │   A04      A06      │
└──────────────────┴─────────────────────┘
```

## Chuẩn giao diện

| Chủ đề | Chuẩn |
|---|---|
| POS | Đơn điển hình tối đa 6 chạm. Ô chạm từ 64px, cách nhau từ 8px. Nút hủy đặt xa nút thu tiền |
| Chống bấm nhầm | Xóa món thì cho hoàn tác thay vì hỏi lại. Hủy và hoàn tiền luôn hỏi lý do. Chạm đúp không sinh hai đơn |
| KDS | Tên món từ 28px, đọc ở khoảng 0,7 m. Số đơn từ 48px, đọc ở khoảng 1,1 m trên tablet 10 inch (tính theo quy tắc chiều cao chữ = khoảng cách / 200) |
| TV | Số từ 160px, đọc ở khoảng 11 m trên TV 43 inch (tính theo quy tắc chiều cao chữ = khoảng cách / 200) |
| Bốn trạng thái | Đang tải, lỗi, trống, mất mạng: mỗi màn hình có đủ, và chụp lại để xem khi nghiệm thu. Ảnh để ở máy, không commit (QD-43) |
| Tiếng Việt dài | Dữ liệu mẫu có tên món 60 ký tự và ghi chú 200 ký tự. Xuống dòng, không tràn, không cắt mất giá |
| Kích thước thử | POS 1366×768 và 1920×1080, KDS 1280×800, TV 1920×1080, quản trị 390×844 (giả định, chưa mua thiết bị). Thử lại trên máy thật khi có |
| Phong cách | Lấy ý từ phiếu order giấy: nền sáng ấm, chữ đậm, một màu nhấn, font Be Vietnam Pro lưu trong repo. Không dùng lưới thẻ số liệu kiểu dashboard |

## Phần nhìn

> **Không được duyệt.** Chủ dự án xem ảnh T-003 và T-004 ngày 29/12/2026: không chỉ thô mà xấu. Làm lại ở T-023 (QD-44). Phần dưới tả bản đang chạy. Luồng thao tác (QD-28) không đổi.

Giá trị màu, chữ và khoảng cách nằm ở `apps/web/src/styles/global.css`. Bảng này chỉ nói dùng thế nào.

| Biến | Dùng cho |
|---|---|
| `--desk`, `--paper` | Mặt bàn và tờ giấy. Thứ bấm được hoặc đọc được nằm trên giấy, mặt bàn để trống |
| `--ink`, `--ink-soft` | Chữ chính và chữ phụ. Chữ phụ vẫn đọc được trên cả hai nền |
| `--accent` | Màu nhấn duy nhất, xanh mực bút bi. Nền đặc chỉ cho **một** việc chính trên màn hình (Thu tiền, Đủ tiền, Gửi lại), và số gọi |
| `--accent-tint` | Thứ đang chọn: tùy chọn, dòng đơn. Kèm viền đậm, không chỉ đổi màu |
| `--alert`, `--alert-tint` | Chỉ khi nhân viên phải làm gì đó: chưa chọn, mất mạng, đơn chưa lưu |
| `--touch`, `--gap` | Ô chạm và khoảng cách nhỏ nhất |

- **Đơn là một tờ phiếu:** mép trên răng cưa, đường xé nét đứt, số gọi to nhất. Các phần khác giữ phẳng, không đổ bóng hay chuyển màu.
- **Ba độ đậm:** 400 để đọc, 600 cho tên và nút, 800 cho số tiền, số gọi và việc chính.
- **Bị khóa** thì viền đứt, nền trong. Nút thu tiền bị khóa luôn ghi lý do ngay trong nút.
- Kích thước tính theo `rem`, cỡ gốc lớn dần theo màn hình POS. Không có hiệu ứng chuyển động.

## Làm phần nhìn cho giao diện thật

Áp dụng từ T-003 (QD-29). Luồng thao tác giữ như bản phác, phần nhìn thiết kế lại.

1. `ibelick/create-design-md`: chốt màu, chữ, khoảng cách trước khi viết màn hình đầu tiên. Đã làm ở T-003, kết quả là mục "Phần nhìn", không có file `DESIGN.md` riêng. Màn hình mới dùng lại, thiếu gì mới thêm.
2. `ibelick/baseline-ui`: theo khi viết từng màn hình.
3. `ibelick/improve-ui` và `ibelick/fixing-accessibility`: rà lại trước khi gọi agent `danh-gia`.
4. Gửi ảnh màn hình cho chủ dự án xem phần nhìn ở T-003.

Skill nói khác tài liệu của dự án thì theo tài liệu của dự án. Ví dụ đã biết ở `baseline-ui`: hộp thoại hỏi lại khi xóa (ở đây dùng hoàn tác), cắt bớt chữ dài (ở đây phải xuống dòng), bắt dùng Tailwind (ở đây dùng CSS thường, QD-33).
