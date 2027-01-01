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

**Đăng nhập** (T-006): chạm tên, gõ PIN, đủ sáu số là vào, không có nút xác nhận. "Đổi người" ở thanh dưới, giỏ đang bán giữ nguyên cho người kế tiếp. Ô PIN không phải ô mật khẩu, để Chrome không hỏi lưu PIN vào máy dùng chung.

**Ghép máy:** `/pos`, `/kds` và `/display` cùng hiện ô nhập mã khi máy chưa đăng ký hoặc mở sai màn hình. Ghép xong tự về đúng màn hình của máy.

## KDS

Tablet ngang, mỗi đơn một hàng, đơn cũ nhất ở trên
```
┌ A05  11 phút │ 2 Trà đào L                          [XONG ĐƠN] ┐
│              │   Ít đá                                         │
├ A07   6 phút │ 1 Bạc xỉu M  ✓     │ 1 Cà phê đen M [XONG ĐƠN] ┤
├ A08   1 phút │ 1 Cà phê sữa đá M  │ 1 Bạc xỉu M    [XONG ĐƠN] ┤
└────────────────────────────────────────────────────────────────┘
  Vừa xong: A04  [Hoàn tác]                      3 đơn đang làm
```
Đơn máy bán hàng chưa xác nhận (QD-30) có thêm hai dạng thẻ. Các đơn khác không bị đẩy chỗ.
```
├ A09   0 phút │ (mờ) 1 Latte M                Chờ máy bán hàng  ┤
├ A06   1 phút │ KIỂM PHIẾU                    [Không có phiếu,  ┤
│              │ Có phiếu dải đen A06 thì       pha theo KDS]    │
│              │ pha theo phiếu, không bấm gì                    │
```

- Hai dạng này nằm nguyên chỗ và nguyên cỡ của thẻ thường, chỉ đổi nội dung.
- Chạm món là đánh dấu xong, chạm lần nữa là bỏ dấu. "Vừa xong" giữ ba đơn gần nhất.
- Ở 1280×800, đơn một tới ba món: thấy trọn 8 đơn khi mỗi món có tên tối đa hai dòng và không ghi gì thêm, hoặc tên một dòng với tùy chọn và ghi chú chung một dòng. Nhiều chữ hơn thì hàng cao thêm và thấy ít đơn hơn. Từ món thứ tư thì xuống dòng trong hàng của đơn, toàn đơn bốn món thì thấy trọn nhiều nhất 5. Ghi chú dài chỉ làm cao đơn của nó.
- Có thẻ rời đi thì các thẻ sau dồn chỗ, nên màn hình bỏ qua lần chạm trong 0,5 giây sau đó.
- Nút "Xong đơn" chỉ có viền màu nhấn, vì mỗi thẻ có một nút.

## Màn hình gọi số

TV, hai kệ chạy hết chiều ngang (QD-46)
```
┌ Mời lấy (nền màu nhấn) ─────────────────┐
│    [ly][ly]       [ly]       [ly][bánh] │
│ ═══════════════════════════════════════ │
│      A12          A10          A09      │
├ Đang làm ───────────────────────────────┤
│   [ly][nhạt]   [nhạt]   [ly][nhạt] +2   │
│ ═══════════════════════════════════════ │
│      A11         A13         A14        │
└ Bếp & Ly ───────────────────────────────┘
```

- "Đang làm" cũ nhất đứng đầu. "Mời lấy" vừa xong đứng đầu.
- Món của đơn đứng trên kệ, số treo dưới kệ. Món chưa pha xong thì ly nhạt, KDS đánh dấu xong món nào thì ly món đó đầy. Đơn quá ba món thì vẽ hai món rồi ghi "+3".
- Mỗi kệ năm số một hàng. Từ đơn thứ sáu thì thành hai hàng và bỏ hình món. Quá 10 số thì ghi "và 3 số nữa" cạnh tên kệ. Kệ "Mời lấy" có tối đa ba đơn thì số to 224px.
- Vắng khách thì hai kệ bày món của quán. Chỉ một kệ trống thì kệ đó bày ly rỗng, để khách đang chờ không tưởng là món của mình.
- **Mất kết nối** (GS-2): thanh dưới thành đỏ và nhắc khách nghe nhân viên gọi. Số vẫn hiện nhưng kệ "Mời lấy" mất nền màu nhấn, ly mất màu, chữ mảnh, kệ viền đứt.
- Cỡ chữ theo tỷ lệ màn hình, 160px là ở 1920×1080.

## Quản trị

Điện thoại của chủ, `/admin`, một cột (T-007)
```
┌ Quản trị                  [Thoát] ┐
│ [Thiết bị]  [Nhân viên]           │
│ Quầy A                            │
│ Bán hàng, số gọi chữ A. Ghép ngày…│
│ [Lấy mã ghép]  [Thu hồi…]         │
│ ═════════════════════════════════ │
│ Gọi số                            │
│ ┌ K7MP-X4RD ────────────────────┐ │
│ │ Trên máy đó, mở …/display     │ │
│ └───────────────────────────────┘ │
│ [           Thêm máy            ] │
└───────────────────────────────────┘
```

- Đăng nhập một lần bằng email, mật khẩu và mã xác thực. Sai thì chỉ xóa ô mã.
- Mã ghép hiện ngay trong ngăn của máy, và tự ẩn khi máy kia ghép xong.
- Thu hồi không hoàn tác được nên phải bấm hai lần, kèm lời giải thích. Cho nghỉ thì hoàn tác được bằng "Cho làm lại" nên không hỏi.
- Mất phản hồi khi lưu thì nói "chưa rõ đã lưu chưa" và tải lại danh sách, không nói là chưa lưu.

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
| Phong cách | Kệ ly (QD-45): mỗi món là một hình ly tô đúng các lớp của nó, đứng trên kệ. Nền xanh men ngọc, một màu nhấn, font Bricolage Grotesque lưu trong repo. Không dùng lưới thẻ số liệu kiểu dashboard |

## Phần nhìn

Hướng "Kệ ly", chủ dự án chọn ngày 30/12/2026 trên bản phác (QD-45). Giá trị màu, chữ và khoảng cách nằm ở `apps/web/src/styles/global.css`. Bảng này chỉ nói dùng thế nào.

| Biến | Dùng cho |
|---|---|
| `--desk`, `--counter`, `--paper` | Nền sau kệ, bảng tùy chọn, và giấy trắng của đơn hay nút |
| `--rule` | Thanh kệ, vạch ngăn, viền đứt của nút bị khóa |
| `--ink`, `--ink-soft` | Chữ chính và chữ phụ. `--ink` cũng là nền đặc của thứ đang chọn (danh mục, tùy chọn), số đơn trên KDS và thanh dưới |
| `--accent` | Màu nhấn duy nhất. Nền đặc chỉ cho **một** việc chính trên màn hình (Thu tiền, Đủ tiền, Gửi lại, kệ "Mời lấy" trên TV) |
| `--accent-tint` | Dòng đơn đang chọn, món đã pha xong |
| `--written` | Ghi chú của khách trên KDS |
| `--alert`, `--alert-tint` | Chỉ khi nhân viên phải làm gì đó: chưa chọn, mất mạng, kiểm phiếu, đơn chưa lưu |
| `--touch`, `--gap` | Ô chạm và khoảng cách nhỏ nhất |

- **Hình món** ở `apps/web/src/components/Drawing.tsx`, tìm theo tên món. Món chưa có hình ra ly trơn, vẫn bán bình thường. Hình chỉ để nhìn nhanh, tên món luôn đi kèm. Riêng TV chỉ có hình và số, vì khách nhận món theo số.
- **Ba độ đậm:** 400 để đọc, 600 cho nút, 800 cho tên món, số tiền, số gọi và việc chính.
- **Bị khóa** thì viền đứt, nền trong. Nút thu tiền bị khóa luôn ghi lý do ngay trong nút. Món tạm hết thì ly mờ và ghi "Tạm hết".
- Kích thước tính theo `rem`, cỡ gốc lớn dần theo màn hình POS. Không có hiệu ứng chuyển động, đổ bóng hay chuyển màu.
- `tests/e2e/look.spec.ts` canh tương phản chữ, cỡ và khoảng cách ô chạm.

## Làm phần nhìn cho giao diện thật

Áp dụng từ T-003 (QD-29). Luồng thao tác giữ như bản phác, phần nhìn thiết kế lại.

1. `ibelick/create-design-md`: chốt màu, chữ, khoảng cách trước khi viết màn hình đầu tiên. Đã làm ở T-003, kết quả là mục "Phần nhìn" (thay ở T-023), không có file `DESIGN.md` riêng. Màn hình mới dùng lại, thiếu gì mới thêm.
2. `ibelick/baseline-ui`: theo khi viết từng màn hình.
3. `ibelick/improve-ui` và `ibelick/fixing-accessibility`: rà lại trước khi gọi agent `danh-gia`.
4. Gửi ảnh màn hình cho chủ dự án xem phần nhìn ở T-003.

Skill nói khác tài liệu của dự án thì theo tài liệu của dự án. Ví dụ đã biết ở `baseline-ui`: hộp thoại hỏi lại khi xóa (ở đây dùng hoàn tác), cắt bớt chữ dài (ở đây phải xuống dòng), bắt dùng Tailwind (ở đây dùng CSS thường, QD-33).
