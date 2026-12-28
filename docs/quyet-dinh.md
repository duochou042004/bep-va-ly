# Nhật ký quyết định

Thêm mục mới ở cuối bảng. Đổi quyết định cũ thì sửa trạng thái thành "Thay bằng QD-xx", không xóa.
Mục [Chốt] trong brief chỉ chủ dự án được đổi.

| Mã | Quyết định | Lý do | Phương án đã loại | Trạng thái |
|---|---|---|---|---|
| QD-01 | Order tại quầy, tự chọn chỗ, gọi bằng số. QR chỉ để thanh toán | Brief §1 | Quản lý bàn, QR mở menu | Chốt |
| QD-02 | Astro, .NET 10 / C# 14, PostgreSQL, Cloudflare | Brief §7.1 | – | Chốt |
| QD-03 | Một quán trước, dữ liệu có `tenant` và `store` ngay từ đầu | Brief §7.9 | Thêm sau, tốn công sửa | Chốt |
| QD-04 | Một backend chia module. Không microservice, hàng đợi, Redis, Kubernetes | Một quán, chưa có số đo cho thấy cần | – | Chốt |
| QD-05 | Mất mạng chỉ bán tiền mặt tại quầy | Brief §6 | Offline cho mọi kênh | Duyệt 26/12/2026 |
| QD-06 | Hóa đơn điện tử ở giai đoạn 2. Mốc 1 tỷ cộng theo `tenant` | Mốc tính trên tổng doanh thu của người nộp thuế. Cần kế toán xác nhận | Cộng theo quán | Duyệt 26/12/2026 |
| QD-07 | In qua chương trình .NET ở `localhost`, gọi từ trang POS | Trình duyệt không gửi ESC/POS tới máy in. Service worker không xin được quyền gọi `localhost` | Máy in cloud | Duyệt, S3 đạt 28/12/2026 |
| QD-08 | SignalR chỉ báo "có thay đổi", màn hình tự tải lại, hỏi lại mỗi 15 giây | Mất tin không làm sai màn hình | Gửi cả dữ liệu qua SignalR | Duyệt 26/12/2026 |
| QD-09 | Test với PostgreSQL thật từ `compose.yaml` hoặc dịch vụ của CI, không dùng Testcontainers | Bớt một thư viện, không cần Docker lồng Docker | Testcontainers, SQLite | Duyệt 26/12/2026 |
| QD-10 | PostgreSQL 18, TypeScript 6 | PostgreSQL 19 mới là preview trên PlanetScale. `@astrojs/check` chưa hỗ trợ TypeScript 7 | Bản mới nhất | Duyệt 26/12/2026 |
| QD-11 | GitHub **công khai**, chạy CI. GitLab chỉ là bản sao, không chạy CI | Chủ dự án chọn, để dùng CI thoải mái | GitLab riêng tư | Chốt 26/12/2026 |
| QD-12 | `develop` để gộp việc, `main` chỉ để phát hành | Chủ dự án chọn | Chỉ dùng `main` | Chốt 26/12/2026 |
| QD-13 | Claude tự làm và tự merge vào `develop` khi đạt. Chỉ dừng hỏi việc quan trọng, danh sách ở [quy-trinh.md](quy-trinh.md) | Chủ dự án chọn | Chủ dự án merge mọi PR | Chốt 26/12/2026 |
| QD-14 | Backlog là file trong repo | Đi cùng commit, kiểm tra được bằng script | Issue | Duyệt 26/12/2026 |
| QD-15 | Giai đoạn 1 chỉ hoàn cả đơn | Két dễ khớp. `refunds` có cột số tiền nên sau này thêm hoàn một phần được | Hoàn từng món | Duyệt 26/12/2026 |
| QD-16 | Nhân viên được hủy và hoàn tiền, bắt buộc lý do và nhật ký | Chủ không phải lúc nào cũng có mặt | Cần PIN của chủ | Duyệt 26/12/2026 |
| QD-17 | Số gọi dạng `A07`, do máy bán hàng cấp cho mọi đơn quầy | Phiếu giấy và KDS luôn cùng số, kể cả khi mất phản hồi từ server | Server cấp, chỉ đơn offline có tiền tố | Duyệt 26/12/2026 |
| QD-18 | Có nộp/rút tiền két trong ca, chỉ gồm số tiền và lý do | Thiếu nó thì ca nào cũng lệch | Không làm | Duyệt 26/12/2026 |
| QD-19 | VietQR giai đoạn 1 có sẵn số tiền, nhân viên tự xác nhận | Khách khỏi gõ sai số tiền | QR không có số tiền | Duyệt 26/12/2026 |
| QD-20 | Đơn đã in phiếu offline vào thẳng "Hoàn tất", không lên KDS | Đã pha theo phiếu, lên KDS dễ pha lần hai | Đưa vào KDS | Duyệt 26/12/2026 |
| QD-21 | Thử Cloudflare Containers ở NM-6, trần 10 USD. Trượt thì dùng VPS + Cloudflare Tunnel | Chế độ chọn được vùng APAC đã bị ngừng khuyến khích, chế độ thay thế còn beta và không chọn được vùng | Dùng luôn không thử | Duyệt, chờ NM-9 |
| QD-22 | Docker hoặc Podman, máy có cái nào dùng cái đó | Dự án có thể chuyển máy | Ép một loại | Chốt 26/12/2026 |
| QD-23 | Trò chuyện và prompt mở phiên sau bằng tiếng Anh. Tài liệu và giao diện tiếng Việt, tên trong code tiếng Anh | Chủ dự án chọn | – | Chốt 26/12/2026 |
| QD-24 | Mỗi tác vụ do một agent có context riêng đánh giá, tự chạy kiểm tra | Người viết code khó thấy lỗi của mình | Tự đánh giá | Chốt 26/12/2026 |
| QD-25 | Đơn tiền mặt hoàn bằng tiền mặt. Đơn VietQR hoàn bằng tiền mặt hoặc chuyển khoản, có lưu cách hoàn | Hoàn tiền mặt làm két vơi đi, không lưu thì đóng ca bị lệch | Luôn hoàn theo cách đã trả | Claude quyết ở NM-2 |
| QD-26 | Khách đã chuyển khoản thì server vẫn nhận đơn khi món vừa hết hoặc vừa đổi giá, và đánh dấu | Tiền đã vào tài khoản, từ chối thì mất dấu khoản tiền. Cùng nguyên tắc với đơn offline | Từ chối như đơn tiền mặt | Claude quyết ở NM-2 |
| QD-27 | Nhân viên được báo tạm hết và bán lại trên POS, không ẩn món hay sửa giá | Người đứng quầy biết hết món trước, chủ không phải lúc nào cũng có mặt | Chỉ chủ, trong trang quản lý | Claude quyết ở NM-2 |
| QD-28 | Luồng thao tác trong bản phác NM-2 | Chủ dự án bấm thử và đồng ý. Phần nhìn của bản phác còn thô, chưa duyệt | – | Chốt 27/12/2026 |
| QD-29 | Khi làm giao diện thật (từ T-003), dùng các skill của UI Skills (`https://www.ui-skills.com/mcp`, công cụ `list_skills`, `get_skill`). Cách dùng ở [man-hinh.md](man-hinh.md) | Chủ dự án thấy bản phác chưa đẹp và chỉ nguồn này | Trau chuốt bản phác, vì sẽ bỏ đi | Chốt 27/12/2026, danh sách skill do Claude chọn |
| QD-30 | Đơn mới lên KDS ở dạng mờ, POS xác nhận đã nhận phản hồi thì mới được pha theo KDS. Quá 10 giây chưa xác nhận thì phiếu giấy thắng. Chi tiết ở [kien-truc.md](kien-truc.md) | Thẻ KDS hiện trước phiếu khoảng 3 giây, không chặn thì dễ pha hai lần. Thêm một lượt gọi ngắn cho mỗi đơn | Chỉ in lời nhắc trên phiếu: KDS vẫn hiện trước. Giấu hẳn đơn cho tới khi xác nhận: mất lời xác nhận là mất đơn | Claude quyết ở NM-3 |
| QD-31 | Database tự chặn sai sót bán hàng: ràng buộc cho hủy và hoàn, số gọi, ca mở, và quyền sửa theo từng cột. `shifts.version` tăng theo mỗi khoản tiền | Lỗi trong code không làm sai tiền. Một câu lệnh vừa kiểm ca vừa khóa ca | Chỉ kiểm trong C#. Trigger | Claude quyết ở NM-3 |
| QD-32 | Tài khoản dùng bảng `staff` riêng. Thiết bị đăng ký bằng mã ghép dùng một lần | Một bảng cho cả PIN và quản trị. TV không phải gõ mật khẩu của chủ | ASP.NET Core Identity: thêm 7 bảng, không có PIN theo thiết bị | Claude quyết ở NM-3 |
| QD-33 | CSS thường: biến CSS dùng chung, style riêng theo component. Không Tailwind | Chỉ có vài màn hình với cỡ chữ và ô chạm riêng, trình duyệt đã có sẵn đủ thứ cần. Bớt một công cụ | Tailwind: nhanh khi nhiều trang, nhưng thêm thư viện và lớp tên riêng | Claude quyết ở NM-4 |
| QD-34 | Biome lo định dạng và lint cho TypeScript, Astro, CSS. `dotnet format` và analyzer có sẵn lo C#. Test logic web bằng `node:test` | Một gói thay cho khoảng sáu gói. Phần đọc file `.astro` của Biome còn thử nghiệm, trục trặc thì chuyển | ESLint + Prettier kèm plugin. Vitest | Claude quyết ở NM-4 |
| QD-35 | CI gồm hai check bắt buộc: `check` (đúng `pnpm check`, PostgreSQL từ `compose.yaml`) và `gitleaks` (image chính thức). Nhánh phải mới nhất thì mới merge được. Action ghim theo mã commit | Máy dev và CI chạy cùng một lệnh nên không lệch nhau. Code được merge đúng là code đã kiểm tra | `gitleaks-action`: thêm một action và token. Bật PostgreSQL bằng `services` của CI: phiên bản nằm hai nơi | Claude quyết ở NM-5 |
| QD-36 | Một workflow chạy tay cho cả deploy và quay lui, chọn theo tag. Migration là một bước riêng trước khi thay ứng dụng, không bao giờ quay lui. Chi tiết ở [van-hanh.md](van-hanh.md) | Đường quay lui được dùng ở mỗi lần deploy nên không bị hỏng ngầm | Tự deploy khi merge: có thể đổi bản giữa giờ bán. `wrangler rollback`: tài liệu không nói có đổi lại image của container. Ứng dụng tự chạy migration lúc khởi động | Claude quyết ở NM-5 |
| QD-37 | Sau khi trang POS tải lại, luôn hỏi quầy pha trước khi in phiếu dải đen. Chi tiết ở [kien-truc.md](kien-truc.md) | S1 cho thấy luật cũ (chỉ hỏi khi đơn đã thu quá 10 giây) làm 2 trong 200 đơn bị pha hai lần: máy tắt rồi mở lại trong vài giây, phiếu ra sau mốc 10 giây | Kéo dài mốc 10 giây: mọi đơn mất xác nhận đều phải chờ lâu hơn | Claude quyết ở NM-6 |
| QD-38 | Trang POS tự vẽ phiếu thành ảnh đen trắng rộng 576 chấm, chương trình in chỉ chuyển ảnh cho máy in. Chữ nhỏ nhất 26 chấm, chiều cao dòng đo từ font | S2 đạt mà không cần thư viện vẽ chữ trong .NET. Dưới cỡ 26 có cặp chữ chỉ khác nhau 4 đến 5 chấm. Dòng cao theo tỉ lệ cố định làm dấu chồng của chữ hoa (Ẫ, Ỗ) chạm dòng trên | Vẽ chữ trong chương trình .NET: thêm thư viện và font. In bằng bảng mã của máy in: tùy đời máy, dễ mất dấu | Claude quyết ở NM-6, chờ in giấy thật |
| QD-39 | Giai đoạn dựng phần mềm không trả tiền cho Cloudflare. S4 chỉ làm phần thử được tại máy, phần phải chạy trên Cloudflare chuyển sang NM-9, xong trước khi dựng deploy (T-022) và sao lưu (T-021) | Chủ dự án chọn 28/12/2026: chưa vội, ngân sách đang hẹp, cần chắc chắn trước. Các tác vụ khác không phụ thuộc nơi chạy, vì API không dùng thứ gì riêng của Cloudflare | Mua gói Workers Paid ngay. Bỏ Cloudflare, chọn VPS khi chưa đo | Chốt 28/12/2026 |

## Số đo NM-6

Đo ngày 28/12/2026 trên Linux. Cách chạy lại ghi ở đầu mỗi file trong `spikes/nm-6-*`.

| Mã | Kết luận | Số đo | Chưa kiểm chứng |
|---|---|---|---|
| S1 | **Đạt** với QD-37 | 6 lần chạy, mỗi lần 200 đơn, Chromium và PostgreSQL thật. Mỗi lần có 9 đến 14 đợt mất mạng, 37 đến 63 phản hồi bị mất, 3 đến 14 lần trình duyệt bị giết và 7 đến 10 lần tải lại trang. Mất 0, trùng 0, đổi số 0, pha hai lần 0, bỏ sót 0. Có mạng lại thì 55 đến 98 đơn chờ lên hết trong 19 đến 34 giây. Cố ý gửi lại bằng mã mới thì ra 228 đơn, dùng luật cũ thì 2 đơn pha hai lần, nên phép thử bắt được lỗi | Server và KDS là bản thử, chưa phải API thật. Người pha và nhân viên là mô phỏng, luôn trả lời đúng khi được hỏi. Chưa thử hai tab POS cùng mở, mất điện, và mở lại trang khi mất mạng (S3 có thử phần này) |
| S2 | **Đạt** trên ảnh | 146 chữ đều có trong Be Vietnam Pro. Từ cỡ 26, hai chữ giống nhau nhất vẫn khác 7 chấm. Tên 60 ký tự và ghi chú 199 ký tự không mất chữ, không tràn, không đè giá. Đọc ngược lệnh ESC/POS trùng ảnh từng chấm. Vẽ một phiếu mất 24 đến 50 ms, nặng 56 đến 70 KB. Ảnh: [phiếu pha chế](bang-chung/NM-6/phieu-pha-che.png), [hóa đơn tạm](bang-chung/NM-6/hoa-don-tam.png), [bảng chữ](bang-chung/NM-6/bang-chu.png) | In giấy thật: độ đậm, tốc độ, máy in có nhận lệnh `GS v 0` không |
| S3 | **Đạt** | Chrome 159.0.8154.112, trang HTTPS ở IP công khai giả lập. [Chrome hỏi một lần](bang-chung/NM-6/hoi-quyen-localhost.png). Sau đó 35 phiếu không bị hỏi lại, qua tải lại trang, tắt mở lại, bị tắt đột ngột, và mất mạng hẳn rồi mở lại Chrome. Mỗi lệnh dưới 10 ms. Service worker tự gọi thì bị chặn. Chính sách `LoopbackNetworkAllowedForUrls` cho phép không cần hỏi | Chrome trên Windows, bản Chrome sau 159, và quyền còn giữ sau nhiều tuần không |
| S4 | **Chưa kết luận được về Cloudflare.** Phần thử tại máy **đạt**, phần còn lại ở NM-9 (QD-39) | Worker, Durable Object và container chạy đủ đường trong `workerd`, phần lõi mã nguồn mở của Cloudflare: 40/40 lần khởi động được, sẵn sàng sau 1,2 đến 1,7 giây. Container bị giết thì WebSocket tự nối lại sau 1,8 giây. WebSocket giữ đủ 4 giờ: chỉ đứt đúng lần cố ý giết container ở giữa, hai đoạn liền 120 phút. Tạo đơn trong container p95 15 ms. `wrangler deploy --dry-run` đạt. API thật với 1 GiB và 1/4 vCPU: khởi động p95 5,5 giây, dùng 51 MB bộ nhớ. Từ mạng đang dùng tới Cloudflare (SIN): p50 46 ms, p95 148 ms | Mọi thứ thuộc về Cloudflare: container có nằm ở Singapore không, bị dời hay khởi động lại bao lâu một lần, thời gian tạo đơn thật, WebSocket qua mạng thật. Mạng của quán |

**S4 cho biết trước điều Cloudflare phải đạt:** lấy 300 ms trừ 148 ms đường mạng và 67 ms xử lý (p95 của `GET /api/health` với 1/4 vCPU), chia cho khoảng 8 lượt hỏi database của một đơn, thì container phải cách database không quá khoảng 10 ms. Nghĩa là cả hai cùng ở Singapore, "ở châu Á" là chưa đủ. T-002 nên gộp câu lệnh để bớt lượt hỏi.
