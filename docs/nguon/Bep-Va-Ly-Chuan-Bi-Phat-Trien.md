# Bếp & Ly — Nhiệm vụ: Chuẩn bị nền móng trước khi phát triển

> Người thực hiện: Claude Code.
> Đi kèm: `Bep-Va-Ly-Project-Brief.md` (gọi tắt là **brief**).
> Brief nói **làm sản phẩm gì**. File này nói **phải chuẩn bị gì trước khi viết tính năng đầu tiên**.
> Cập nhật: 26/12/2026

---

## 0. Đọc phần này trước

**Việc cần làm:** từ brief, dựng đủ tài liệu, khung dự án, kiểm tra tự động và quy trình làm việc, để sau đó bất kỳ phiên Claude Code nào cũng bắt tay vào giai đoạn 1 của brief được ngay.

**Bốn bước, có một điểm dừng bắt buộc:**

| Bước | Nội dung | Được sửa file? |
|------|----------|----------------|
| 1. Khảo sát | Đọc brief, môi trường, tài liệu công cụ | Không |
| 2. Thiết kế | Trình bày toàn bộ đề xuất trong câu trả lời, **rồi dừng chờ duyệt** | Không |
| 3. Triển khai | Dựng từng phần đã duyệt, kiểm thử từng phần | Có |
| 4. Nghiệm thu | Chạy thử bàn giao thật giữa hai phiên | Có |

"Bước" ở file này khác "Giai đoạn" trong brief. Khi viết tài liệu, không dùng lẫn hai từ.

**Khi thông tin mâu thuẫn, ưu tiên theo thứ tự:** lời chủ dự án trong phiên hiện tại → quyết định đã được chủ dự án duyệt sau brief → mục **[Chốt]** trong brief → file này → mục **[Đề xuất]** trong brief. Gặp mâu thuẫn phải báo lại, không tự chọn im lặng.

- **[Chốt]**: không tự ý đổi. Nếu thấy có vấn đề nghiêm trọng thì nêu bằng chứng và hỏi.
- **[Đề xuất]**: được phản biện, nhưng phải nêu lý do và ghi vào nhật ký quyết định.

---

## 1. Phạm vi

### Có làm
Mười hạng mục ở mục 3. Hệ thống quản lý context và bàn giao (mục 4) là **một** trong số đó, không phải toàn bộ công việc.

### Không làm
- Tính năng sản phẩm: bán hàng, KDS, menu, báo cáo. Khung dự án chỉ cần chứng minh các phần nối được với nhau.
- Kiosk, web đặt trước, SePay, hóa đơn điện tử. Chỉ chừa chỗ như brief yêu cầu.
- Mua thiết bị, đăng ký dịch vụ trả phí, tạo tài nguyên Cloudflare hay database trên cloud khi chưa được đồng ý.

---

## 2. Nguyên tắc

1. **Gọn nhất mà vẫn đủ.** Đây là dự án cho một quán nhỏ. Mỗi file, công cụ hay quy trình thêm vào phải trả lời được: thiếu nó thì hỏng chuyện gì? Không trả lời được thì bỏ.
2. **Mỗi thông tin một nguồn sự thật.** Nơi khác chỉ trỏ tới, không chép lại. Tận dụng Git, PR/MR, issue, README trước khi tạo file mới.
3. **Hội thoại là tạm thời, trạng thái dự án phải bền vững, bằng chứng phải xác minh được.**
4. **Cưỡng chế bằng máy khi có thể** (hook, CI, quyền truy cập), không trông vào trí nhớ của model. Ưu tiên cơ chế gốc của công cụ.
5. **Không bịa.** Thiếu thông tin thì hỏi hoặc ghi "chưa biết". Chưa chạy thì ghi "chưa kiểm chứng".
6. **Tra phiên bản và tài liệu hiện hành** trước khi chọn thư viện hay cú pháp. Ghim phiên bản cụ thể trong repo.

---

## 3. Mười hạng mục nền móng

Ở Bước 2, đề xuất cho **từng** hạng mục: file nào, nội dung chính, lý do, cách kiểm chứng. Hạng mục nào thấy nên bỏ, gộp hoặc để sau thì nói rõ.

### 3.1. Đặc tả sản phẩm cho giai đoạn 1
- Chuyển brief thành yêu cầu có mã, mỗi yêu cầu có tiêu chí nghiệm thu kiểm tra được.
- Phủ cả trường hợp khó: hủy/hoàn sau thanh toán, hết món giữa chừng, đóng ca lệch tiền, mất mạng lúc đang bán, gửi trùng đơn.
- Bảng thuật ngữ Việt – Anh dùng thống nhất trong code và tài liệu (đơn, món, size, tùy chọn, ca, số gọi…).
- Danh sách điểm brief còn mơ hồ, kèm câu hỏi cho chủ dự án.

**Xong khi:** mọi mục trong giai đoạn 1 của brief đều truy được tới ít nhất một yêu cầu.

### 3.2. Phác màn hình
- Ba màn hình: POS quầy, KDS, màn hình gọi số. Kèm luồng bấm cho một đơn điển hình.
- Mức phác là đủ, mục đích để chủ dự án thấy chỗ cấn **trước khi** viết code.

**Xong khi:** chủ dự án đã xem và đồng ý luồng thao tác.

### 3.3. Kiến trúc và quyết định
- Sơ đồ thành phần, ranh giới module, luồng dữ liệu của một đơn từ lúc bấm tới lúc hoàn tất.
- Máy trạng thái của đơn và của tiền, ghi rõ chuyển trạng thái nào hợp lệ.
- Cách bán offline rồi đồng bộ, và cách chống tạo trùng.
- Nhật ký quyết định: quyết định gì, lý do, phương án đã loại, trạng thái. Nhập các quyết định trong brief vào làm bản ghi đầu.

**Xong khi:** người mới đọc hiểu được vì sao hệ thống có hình dạng như vậy.

### 3.4. Dữ liệu và hợp đồng API
- Mô hình dữ liệu chi tiết từ phần sơ bộ trong brief: bảng, khóa, ràng buộc, chỉ mục, cách tách theo `tenant` và `store`.
- Quy ước API: đặt tên, mã lỗi, phân trang, khóa chống trùng, sự kiện realtime.
- Bộ dữ liệu mẫu: một quán, menu cafe thực tế có size và tùy chọn.

**Xong khi:** thiết kế trả lời được mọi yêu cầu ở 3.1 mà không cần thêm bảng mới.

### 3.5. Khung repo và môi trường dev
- Cấu trúc thư mục theo brief, chỉnh nếu có lý do.
- Khung chạy được: trang Astro + React gọi API .NET, API đọc được PostgreSQL, SignalR gửi được một thông điệp thử. **Không có tính năng nghiệp vụ.**
- Một lệnh để dựng môi trường, một lệnh để chạy toàn bộ kiểm tra.
- README hướng dẫn từ máy trắng tới chạy được. File mẫu cho biến môi trường.

**Xong khi:** clone vào thư mục mới, làm đúng README là chạy được.

### 3.6. Chất lượng và CI
- Định dạng, lint, kiểm tra kiểu cho cả C# và TypeScript.
- Chiến lược test: loại nào kiểm tra điều gì. Test database bằng PostgreSQL thật, không dùng SQLite.
- Mỗi loại test có một test mẫu chạy được.
- CI chạy đúng những lệnh mà máy dev chạy, và chặn merge khi hỏng.

**Xong khi:** một thay đổi cố tình làm sai bị CI chặn. Phải thử thật và lưu bằng chứng.

### 3.7. Quy trình Git và phát hành
- Đặt tên nhánh, quy ước commit, mẫu PR/MR có mục bằng chứng.
- Bảo vệ nhánh chính. Ai được merge là do chủ dự án quyết định (mục 7).
- Cách đánh phiên bản và quay lui. Pipeline deploy chỉ cần thiết kế, chưa cần chạy.

### 3.8. Bảo mật và an toàn dữ liệu
- Không để secret trong repo. Quét secret trước khi commit và trong CI.
- Danh sách rủi ro ngắn, tập trung vào: PIN nhân viên, giả thông báo tiền vào, sửa giá từ client, lộ dữ liệu giữa các quán, xóa lịch sử bán hàng.
- Kế hoạch sao lưu và thử khôi phục.
- Quyền cho Claude Code: lệnh nào tự chạy, lệnh nào phải hỏi, lệnh nào cấm.

### 3.9. Thử trước các rủi ro kỹ thuật
Code thử nằm riêng, không trộn vào code sản phẩm. Mỗi thử nghiệm có câu hỏi, cách đo, ngưỡng đạt và kết luận ghi vào nhật ký quyết định.

| Thử nghiệm | Làm được ngay? |
|------------|----------------|
| Bán offline rồi đồng bộ, không mất và không trùng đơn | Có, chạy trên máy dev |
| Tạo phiếu ESC/POS tiếng Việt có dấu, xuất ra ảnh để xem | Một phần. In giấy thật chờ có máy in |
| Trang web gọi chương trình in qua `localhost` trên trình duyệt hiện hành | Có |
| .NET 10 trên Cloudflare Containers nối PostgreSQL và giữ WebSocket | Cần tài khoản và có thể tốn phí, **phải hỏi trước** |

### 3.10. Backlog cho giai đoạn 1
- Mỗi tác vụ có: mã, mô tả, ưu tiên, trạng thái, phụ thuộc, yêu cầu liên quan, tiêu chí nghiệm thu.
- Mỗi tác vụ đủ nhỏ để làm xong trong một phiên và một PR/MR.
- Tác vụ đầu tiên là lát cắt mỏng như brief: menu mẫu → bán tiền mặt → KDS → gọi số.

**Xong khi:** lấy tác vụ đầu tiên ra làm được ngay mà không phải hỏi thêm.

---

## 4. Hệ thống quản lý context và bàn giao

Mục tiêu: phiên mới tiếp tục công việc an toàn mà không cần lịch sử hội thoại. Thiết kế gọn nhất có thể, dùng chung tài liệu với mục 3, **không tạo bản trùng**.

### 4.1. Chính sách context (cửa sổ 1M)

| Mức đang chiếm | Hành động |
|----------------|-----------|
| Dưới 250K | Làm bình thường. Ghi mức context sau mỗi lần merge PR/MR |
| 250K – dưới 300K | Làm xong vòng lặp tác vụ hiện tại rồi bàn giao |
| Từ 300K (giới hạn mềm) | Không nhận tác vụ mới. Hoàn thành hoặc tạm dừng an toàn bước đang làm, rồi bàn giao |
| Từ 400K (giới hạn cứng) | Bàn giao phải đã xong. Không làm thêm gì |

Ngoài ra, phải bàn giao **ngay trước câu trả lời cuối** khi chủ dự án từ chối hoặc hoãn tác vụ tiếp theo, hoặc phiên kết thúc mà không còn tác vụ dở.

Nếu cửa sổ thực tế không phải 1M, hoặc context tự nén trước 400K: báo rõ và đề xuất ngưỡng thay thế, không tự đổi.

### 4.2. Thành phần bắt buộc

Với mỗi thành phần, ghi rõ: **nằm ở đâu, ai cập nhật, cập nhật khi nào, nạp lúc khởi động hay chỉ khi cần.**

1. **Chỉ dẫn cốt lõi** (`CLAUDE.md` hoặc `AGENTS.md`): ngắn, chỉ gồm quy tắc luôn áp dụng và đường dẫn tới tài liệu khác.
2. **Tài liệu dự án:** đặc tả, kiến trúc, nhật ký quyết định. Dùng lại 3.1, 3.3, 3.4.
3. **Backlog:** dùng lại 3.10. Chỉ đánh dấu xong khi có bằng chứng.
4. **Bằng chứng:** gắn với từng tác vụ hoặc PR/MR, gồm commit, lệnh đã chạy, kết quả, thời điểm, mức context sau khi merge.
5. **Bản bàn giao:** chỉ trạng thái hiện tại và bước tiếp theo, trỏ tới nơi khác thay vì chép.
6. **Prompt mở phiên sau:** xem 4.4.
7. **Skill**, tối thiểu ba cái:
   - *nhận việc:* đọc bản bàn giao, tự kiểm tra repo, chọn tác vụ;
   - *hoàn thành tác vụ:* chạy test, ghi bằng chứng, cập nhật backlog;
   - *bàn giao:* lưu công việc dở, cập nhật trạng thái, tạo prompt mở phiên sau, kiểm tra đủ mục.
8. **Hook hoặc kiểm tra tự động:** cảnh báo ngưỡng, chặn đánh dấu xong khi thiếu bằng chứng, chặn kết thúc bàn giao khi thiếu mục.

### 4.3. Nội dung bản bàn giao

- Mục tiêu hiện tại
- Trạng thái tác vụ (mã, đang ở đâu)
- Nhánh và commit
- Thay đổi chưa commit, chưa push hoặc chưa merge
- Quyết định mới và lý do (trỏ tới nhật ký quyết định)
- Kết quả test kèm lệnh chạy lại
- Rủi ro và điều chưa kiểm chứng
- Bước tiếp theo, cụ thể tới mức làm được ngay

**Lưu ý về commit:** bản bàn giao không thể chứa mã của chính commit chứa nó. Ghi mã commit công việc cuối cùng, và để phiên nhận chấp nhận phần chênh chỉ gồm commit bàn giao.

### 4.4. Prompt mở phiên sau (bắt buộc)

Mỗi lần bàn giao phải tạo **một prompt để chủ dự án chép nguyên vào phiên mới**.

**Yêu cầu:**
- **Dưới 4.000 ký tự**, tính cả khoảng trắng và xuống dòng. Nhắm khoảng 3.500 trở xuống để còn chỗ thêm lời.
- Đếm bằng script theo **ký tự Unicode đã chuẩn hóa NFC**, không đếm byte và không ước lượng. Từ 4.000 trở lên thì bàn giao chưa đạt.
- Tự đủ nghĩa: phiên mới chưa biết gì vẫn làm đúng được.
- Trỏ tới tài liệu, không chép nội dung dài.
- Không chứa secret, token, mật khẩu hay dữ liệu khách hàng.
- Lưu trong repo cùng commit với bản bàn giao, ghi đè bản cũ (Git giữ lịch sử).
- In nguyên văn trong **một khối code** ở câu trả lời cuối của phiên, kèm số ký tự đã đếm.

**Phải có:** dự án và thư mục làm việc; file cần đọc theo thứ tự; nhánh và commit mong đợi; việc phải tự kiểm tra trước; tác vụ tiếp theo và tiêu chí xong; việc còn dở; điều không được làm; điều cần hỏi chủ dự án nếu có.

**Mẫu khởi đầu**, được phép cải tiến:

```text
Bạn tiếp tục dự án Bếp & Ly tại <thư mục>. Phiên trước đã bàn giao, bạn không có lịch sử hội thoại.

ĐỌC THEO THỨ TỰ
1. <chỉ dẫn cốt lõi>
2. <bản bàn giao>
3. Tác vụ <mã> trong <backlog>
Tài liệu khác chỉ mở khi cần.

TỰ KIỂM TRA TRƯỚC KHI SỬA GÌ
- git status, nhánh, commit. Mong đợi: nhánh <tên>, commit công việc <mã>.
- Chạy <lệnh kiểm tra>. Mong đợi: <kết quả>.
- Nếu thực tế khác bản bàn giao: tin thực tế, báo tôi chỗ khác, chưa làm tiếp.

VIỆC TIẾP THEO
<mã – tên tác vụ>. Bắt đầu từ: <bước cụ thể>.
Xong khi: <tiêu chí nghiệm thu>.

CÒN DỞ / RỦI RO
<gạch đầu dòng ngắn, hoặc "không có">

KHÔNG ĐƯỢC
<ràng buộc đang hiệu lực>

CẦN HỎI TÔI
<câu hỏi, hoặc "không có">

Báo lại ngắn gọn kết quả tự kiểm tra, rồi bắt đầu.
```

### 4.5. Phiên nhận việc
- Tự kiểm tra `git status`, nhánh, commit và test trước khi sửa.
- Thực tế khác bản bàn giao thì **tin thực tế** và báo lại.
- Cập nhật trạng thái sau mỗi bước quan trọng, không đợi gần hết context.

### 4.6. Tình huống phải xử lý được
- Công cụ trả kết quả quá lớn.
- Phiên đứt đột ngột, chưa kịp bàn giao.
- Context tự nén trước khi bàn giao.
- Bản bàn giao thiếu, sai hoặc cũ.
- Có commit chưa push, hoặc phiên sau chạy trên máy khác.
- Hai phiên chạy song song trên cùng repo.

### 4.7. Những điều đã tra về Claude Code

Lấy từ tài liệu chính thức ngày 26/12/2026. **Phải kiểm lại với phiên bản đang cài**, vì các điểm này thay đổi theo bản cập nhật.

| Điều đã tra | Hệ quả cho thiết kế |
|-------------|---------------------|
| Dữ liệu gửi cho hook như `Stop` **không có** số token đang dùng, chỉ có kích thước cửa sổ | Hook không tự biết đã tới ngưỡng |
| Status line nhận `context_window.total_input_tokens`, lấy từ phản hồi API gần nhất | Hướng khả thi: script status line ghi số ra file tạm ngoài Git, tách theo `session_id`, để hook đọc |
| `used_percentage` tính theo ngưỡng tự nén, không phải cả cửa sổ | So ngưỡng bằng **số token**, không dùng phần trăm |
| Số token bằng 0 trước phản hồi đầu tiên; sau `/compact`, `current_usage` rỗng tới lần gọi API kế | Phân biệt "chưa có số đo" với "đang thấp" |
| Ngưỡng tự nén chỉnh được (`autoCompactWindow`, lệnh `/autocompact`) | Kiểm tra nó có nằm trên 400K không, nếu không thì chính sách 4.1 vô hiệu |
| Hook `Stop` chặn được, nhưng bị bỏ qua sau 8 lần liên tiếp không gọi công cụ nào. Có cờ `stop_hook_active` | Tránh vòng lặp vô hạn, không coi đây là chốt chặn tuyệt đối |
| `SessionEnd` không chặn được, mặc định chỉ có 1,5 giây | Không đặt việc bàn giao ở đây |
| `PreCompact` chặn được việc tự nén khi chưa chạm giới hạn thật | Có thể dùng để giữ context tới khi lưu xong trạng thái. Phải thử kỹ |
| `SessionStart` có nguồn `compact`, nạp được nội dung vào context, tối đa 10.000 ký tự | Dùng để nạp lại trạng thái sau khi nén |
| `TaskCompleted` chỉ chạy với danh sách việc nội bộ của Claude Code | **Không** bắt được việc sửa trạng thái trong file backlog. Cần thêm kiểm tra ở Git hook hoặc CI |
| Hook lỗi, thiếu file hoặc quá giờ thì mặc định **cho qua** | Kiểm tra quan trọng phải có thêm lớp ở CI |
| Tài liệu khuyên `CLAUDE.md` dưới 200 dòng | Phần chi tiết chuyển sang skill hoặc rule theo đường dẫn |

Nếu cách đo token không chạy trong môi trường đang dùng (terminal, IDE, desktop, cloud), nói rõ và đề xuất phương án khác. Không giả định có công cụ như `get_usage`.

### 4.8. Khi hệ thống này chưa tồn tại
Bước 1 và 2 chưa được ghi file. Nếu phải dừng giữa chừng hoặc tới ngưỡng, viết bản bàn giao và prompt mở phiên sau (vẫn dưới 4.000 ký tự) **ngay trong câu trả lời**. Ở Bước 3, dựng phần bàn giao sớm để dùng luôn cho chính công việc còn lại.

---

## 5. Cách thực hiện

### Bước 1 — Khảo sát (chỉ đọc)
- Đọc hết brief. Liệt kê mâu thuẫn, thiếu sót và giả định.
- Trạng thái thư mục: đã có Git, remote, code, chỉ dẫn nào chưa.
- Công cụ trên máy và phiên bản: Claude Code, .NET SDK, Node, Docker, Git, CLI của GitHub/GitLab.
- Tài liệu chính thức hiện hành của Claude Code và các thành phần trong stack.
- Cách đo mức context, và lượng context tiêu tốn lúc khởi động. Tách **số đo được** và **số ước tính**.

### Bước 2 — Thiết kế (rồi dừng chờ duyệt)
Trình bày trong câu trả lời, theo thứ tự:

1. **Tóm tắt cho chủ dự án**, không quá một trang: sẽ có gì, cần quyết gì, rủi ro lớn nhất.
2. **Kết quả khảo sát** và các điểm mâu thuẫn trong brief.
3. **Đề xuất cho từng hạng mục 3.1 – 3.10.**
4. **Thiết kế hệ thống context và bàn giao:** phân lớp thông tin (luôn nạp / nạp khi cần / trạng thái / bàn giao), bảng thành phần theo 4.2, cơ chế giám sát ngưỡng kèm giới hạn của từng cơ chế, cách xử lý các tình huống ở 4.6.
5. **Cây thư mục cuối cùng**, mỗi file một dòng giải thích.
6. **Lộ trình chia đợt nhỏ:** mỗi đợt ghi file tạo/sửa, cách kiểm thử, tiêu chí nghiệm thu, cách quay lui.
7. **Câu hỏi cần chủ dự án trả lời**, kèm lựa chọn khuyên dùng.

**Dừng ở đây.** Chỉ sang Bước 3 khi chủ dự án nói rõ là duyệt.

### Bước 3 — Triển khai
- Làm từng đợt. Kiểm thử xong đợt này mới sang đợt sau.
- Thứ tự gợi ý: Git và chỉ dẫn cốt lõi → bàn giao tối thiểu → đặc tả và phác màn hình → kiến trúc, dữ liệu → khung repo và CI → thử rủi ro → hook đầy đủ → backlog.
- Phác màn hình (3.2) cần chủ dự án xem trước khi chốt đặc tả.
- Phát hiện điều làm thay đổi thiết kế đã duyệt thì dừng lại hỏi.

### Bước 4 — Nghiệm thu
Chạy thử thật, lưu bằng chứng:
1. Phiên A làm dở một tác vụ nhỏ rồi bàn giao.
2. Phiên B mở mới, **chỉ** nhận prompt mở phiên sau, tự làm tiếp tới xong.
3. Thử thêm ba lỗi: bản bàn giao ghi sai commit; đánh dấu xong khi thiếu bằng chứng; prompt dài quá 4.000 ký tự. Hệ thống phải phát hiện cả ba.

Nếu không tự mở được phiên B, hướng dẫn chủ dự án cách làm và ghi "chưa kiểm chứng" cho tới khi có kết quả.

---

## 6. Ràng buộc

- **Bước 1 và 2:** không tạo hay sửa file, cấu hình, mã nguồn. Không cài thêm gì. Không commit, merge, push.
- **Mọi bước, phải hỏi trước khi:** tạo tài nguyên cloud, làm việc tốn tiền, đăng ký tài khoản, đổi cấu hình ngoài thư mục dự án, xóa dữ liệu, ghi đè lịch sử Git.
- Không đọc, in ra hay ghi lại secret.
- Không báo "xong" khi chưa chạy kiểm tra. Kiểm tra hỏng thì báo hỏng.
- Tài liệu và giao diện viết tiếng Việt. Tên trong code viết tiếng Anh, theo bảng thuật ngữ.

---

## 7. Điều cần hỏi chủ dự án ở Bước 2

Hỏi gộp một lần, mỗi câu kèm lựa chọn khuyên dùng. Bỏ câu nào tự tìm được trong máy hoặc repo.

- Repo đặt ở GitHub hay GitLab? Công khai hay riêng tư?
- Ai được merge vào nhánh chính? **Khi chưa có câu trả lời, Claude Code không tự merge.**
- Claude Code có được tự push nhánh làm việc không?
- Backlog dùng issue của GitHub/GitLab hay file trong repo?
- Có cho thử Cloudflare Containers ngay bây giờ không, chi phí dự kiến bao nhiêu?
- Các điểm mơ hồ tìm thấy trong brief.

---

## 8. Hoàn tất toàn bộ khi

- [ ] Mười hạng mục ở mục 3 đã đạt, hoặc được chủ dự án đồng ý để sau.
- [ ] Clone mới, làm theo README là chạy được, kiểm tra tự động đều qua.
- [ ] CI chặn được một thay đổi cố tình sai.
- [ ] Thử nghiệm bàn giao ở Bước 4 đạt, có bằng chứng.
- [ ] Prompt mở phiên sau có sẵn, dưới 4.000 ký tự, trỏ tới tác vụ đầu tiên của giai đoạn 1.
- [ ] Không còn thông tin nào bị chép ở hai nơi.
- [ ] Mọi điều chưa kiểm chứng đã được liệt kê.

---

## 9. Tài liệu tham khảo

- [Hook](https://code.claude.com/docs/en/hooks)
- [Status line](https://code.claude.com/docs/en/statusline)
- [Bộ nhớ và CLAUDE.md](https://code.claude.com/docs/en/memory)
- [Skill](https://code.claude.com/docs/en/skills)
- [Cửa sổ context và tự nén](https://code.claude.com/docs/en/model-config)
