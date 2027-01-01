<div align="center">

# ☕ Bếp & Ly

**Hệ thống bán hàng cho một quán cà phê nhỏ**<br>
Khách order tại quầy, người pha thấy đơn ngay, TV gọi số mời lấy món.

[![CI của PR gần nhất](https://img.shields.io/github/actions/workflow/status/duochou042004/bep-va-ly/ci.yml?event=pull_request&style=flat-square&logo=githubactions&logoColor=white&label=CI%20c%E1%BB%A7a%20PR%20g%E1%BA%A7n%20nh%E1%BA%A5t)](https://github.com/duochou042004/bep-va-ly/actions/workflows/ci.yml)
[![Commit gần nhất](https://img.shields.io/github/last-commit/duochou042004/bep-va-ly/develop?style=flat-square&label=commit&color=2a3899)](https://github.com/duochou042004/bep-va-ly/commits/develop)
[![Trạng thái: đang làm giai đoạn 1](https://img.shields.io/badge/tr%E1%BA%A1ng%20th%C3%A1i-%C4%91ang%20l%C3%A0m%20giai%20%C4%91o%E1%BA%A1n%201-f6c63c?style=flat-square)](docs/backlog.md)

![.NET SDK](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fduochou042004%2Fbep-va-ly%2Fdevelop%2Fglobal.json&query=%24.sdk.version&style=flat-square&logo=dotnet&logoColor=white&label=.NET%20SDK&color=512bd4)
![Astro](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fduochou042004%2Fbep-va-ly%2Fdevelop%2Fapps%2Fweb%2Fpackage.json&query=%24.dependencies.astro&style=flat-square&logo=astro&logoColor=white&label=Astro&color=bc52ee)
![React](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fduochou042004%2Fbep-va-ly%2Fdevelop%2Fapps%2Fweb%2Fpackage.json&query=%24.dependencies.react&style=flat-square&logo=react&logoColor=white&label=React&color=087ea4)
![TypeScript](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fduochou042004%2Fbep-va-ly%2Fdevelop%2Fpackage.json&query=%24.devDependencies.typescript&style=flat-square&logo=typescript&logoColor=white&label=TypeScript&color=3178c6)
![PostgreSQL](https://img.shields.io/badge/dynamic/regex?url=https%3A%2F%2Fraw.githubusercontent.com%2Fduochou042004%2Fbep-va-ly%2Fdevelop%2Fcompose.yaml&search=postgres%3A(%5B0-9.%5D%2B)&replace=%241&style=flat-square&logo=postgresql&logoColor=white&label=PostgreSQL&color=4169e1)

[Bắt đầu](#bắt-đầu-trên-máy-mới) · [Khi gặp lỗi](#khi-gặp-lỗi) · [Tài liệu](#tài-liệu) · [Đang làm tới đâu](docs/backlog.md)

</div>

> [!NOTE]
> Mới có **màn hình bán hàng thu tiền mặt**, **màn hình pha chế**, **màn hình gọi số** và **trang quản trị** thiết bị, nhân viên, chạy trên máy dev với dữ liệu mẫu. Phần dưới mô tả thứ sẽ làm trong giai đoạn 1. Về sau thêm kiosk và web đặt trước.

## Một đơn đi như thế nào

```mermaid
flowchart LR
    pos["🧾 Quầy<br/>chọn món, thu tiền"] --> api["Máy chủ<br/>tính lại giá, lưu đơn"]
    api --> kds["👩‍🍳 Pha chế<br/>làm từng món"]
    kds -->|xong| tv["📺 Gọi số<br/>mời lấy món"]
    pos -.->|mất mạng| slip["🖨️ Phiếu giấy<br/>pha theo phiếu, nhân viên gọi số"]
```

- 📶 **Mất mạng vẫn bán:** nhận tiền mặt, in phiếu cho người pha, có mạng thì tự đồng bộ.
- 🔁 **Không trùng đơn:** gửi lại bao nhiêu lần cũng chỉ một đơn, một khoản tiền.
- 🔒 **Tiền luôn khớp:** máy chủ tính lại giá, đơn đã trả tiền không xóa, không sửa.

## Bắt đầu trên máy mới

**1. Cài công cụ** (Linux hoặc macOS):

| Công cụ | Phiên bản |
|---|---|
| [Git](https://git-scm.com/downloads), [gh](https://cli.github.com/), [glab](https://gitlab.com/gitlab-org/cli), [gitleaks](https://github.com/gitleaks/gitleaks) | Bản mới |
| [Node.js](https://nodejs.org/en/download) | 26 |
| [pnpm](https://pnpm.io/installation) | 12, tự chuyển sang đúng bản ghim trong `package.json` |
| [.NET SDK](https://dotnet.microsoft.com/download/dotnet/10.0) | 10.0.4xx, từ 10.0.405 (ghim trong `global.json`) |
| [Docker](https://docs.docker.com/engine/install/) hoặc [Podman](https://podman.io/docs/installation) | Kèm lệnh con `compose`. Chạy được không cần `sudo` |

**2. Lấy code và chuẩn bị:**

```bash
gh auth login     # bỏ qua nếu đã đăng nhập
glab auth login   # như trên, chỉ cần để đồng bộ sang GitLab
git config --global user.name "<tên hiện trên commit>"   # bỏ qua nếu đã đặt
git clone https://github.com/duochou042004/bep-va-ly.git
cd bep-va-ly
sh scripts/setup-clone.sh
cp .env.example .env
pnpm install
pnpm exec playwright install chromium
```

Khi `gh` và `glab` hỏi, chọn HTTPS và đồng ý cho Git dùng đăng nhập đó.

`setup-clone.sh` bật hook Git, đặt email commit noreply cho riêng repo này, thêm remote GitLab và báo công cụ còn thiếu. Chromium dùng để chạy test. Linux báo thiếu thư viện thì chạy `pnpm exec playwright install-deps chromium` (cần quyền quản trị).

**3. Chạy ứng dụng:**

```bash
pnpm dev
```

`pnpm dev` tự tạo bảng và nạp dữ liệu mẫu. Trình duyệt mới là máy lạ, nên phải ghép một lần. Mở cửa sổ lệnh thứ hai để lấy mã ghép:

```bash
pnpm pair "Quầy A"
```

Mở http://127.0.0.1:4321/pos, nhập mã, chọn người rồi gõ PIN: Lan là `222222`, Chủ là `111111`. PIN này chỉ có trong dữ liệu mẫu.

Xem đơn vừa bán ở màn hình pha chế: trong cửa sổ ẩn danh, mở http://127.0.0.1:4321/kds rồi nhập mã của `pnpm pair "Pha chế"`. Màn hình gọi số cũng vậy, với `/display` và `pnpm pair "Gọi số"`. Phải tách cửa sổ vì mỗi trình duyệt chỉ nhớ một máy. Ghép lại một máy thì trình duyệt cũ của máy đó mất đăng ký.

Vào trang quản trị: lấy mật khẩu và khóa xác thực bằng lệnh dưới, thêm khóa vào ứng dụng xác thực trên điện thoại (Google Authenticator, 1Password…), rồi mở http://127.0.0.1:4321/admin. Chạy lại lệnh với cùng email là đổi cả hai.

```bash
pnpm owner chu@example.test
```

Sửa code là trang tự cập nhật. Dừng bằng Ctrl+C, dòng "Failed" lúc dừng là bình thường. PostgreSQL vẫn chạy nền, tắt bằng `docker compose stop`.

**4. Dùng thử tại quán** (chỉ dữ liệu mẫu, **không nhận tiền thật**):

```bash
WEB_HOST=0.0.0.0 pnpm dev
```

Lệnh này mở trang web cho mọi máy cùng mạng, không mã hóa đường truyền, và mã máy mẫu cùng PIN mẫu thì ai đọc repo cũng biết. Nên dùng Wi-Fi riêng của quán, không dùng Wi-Fi cho khách, và thử xong thì tắt. Đừng đăng nhập `/admin` từ máy khác lúc này, vì mật khẩu đi qua Wi-Fi không mã hóa. API và database vẫn chỉ mở trên laptop. Xem IP của laptop bằng `ip -4 addr` (Linux) hoặc `ipconfig getifaddr en0` (macOS).

Lấy mã ghép cho từng máy, mỗi mã dùng một lần trong 10 phút. Lần sau mở lại không phải ghép nữa.

| Máy | Lấy mã | Mở rồi nhập mã |
|---|---|---|
| Laptop, bán hàng | `pnpm pair "Quầy A"` | `http://127.0.0.1:4321/pos`, rồi đăng nhập bằng PIN. Phải là `127.0.0.1`: mở qua IP thì trình duyệt tắt `crypto.randomUUID`, không bán được |
| Tablet, pha chế | `pnpm pair "Pha chế"` | `http://<IP laptop>:4321/kds` |
| TV, gọi số | `pnpm pair "Gọi số"` | `http://<IP laptop>:4321/display`, để toàn màn hình |

- Tablet và TV cần Chrome hoặc Edge bản mới. Trình duyệt có sẵn trong TV thường cũ, nên cắm một laptop khác vào TV.
- Còn đơn cũ thì bấm "Xong đơn" hết trên `/kds` từ trước 10 phút, để TV trống lúc bắt đầu.
- Tablet không mở được trang: kiểm tra tường lửa của laptop, và Wi-Fi có chặn các máy thấy nhau không.

**5. Chạy mọi kiểm tra:**

```bash
pnpm check
```

Gồm tài liệu, định dạng, lint, kiểu, build và test. Chạy được cả khi `pnpm dev` đang mở. Tự sửa định dạng: `pnpm format`.

## Khi gặp lỗi

| Dấu hiệu | Cách xử lý |
|---|---|
| Cổng đã có chương trình khác dùng | Đổi cổng trong `.env`. Riêng test đầu cuối dùng cổng 5081 và 4322 trong `playwright.config.ts`, nên mỗi lúc chỉ chạy một `pnpm check` |
| Sai mật khẩu database sau khi sửa `.env` | Mật khẩu chỉ được ghi ở lần chạy đầu. `docker compose down -v` rồi chạy lại, **mất hết dữ liệu dev**, kể cả của clone và worktree khác trên máy, vì dùng chung một database |

Dùng Podman thì thay `docker` bằng `podman` trong các lệnh trên.

## Tài liệu

| Muốn biết | Đọc |
|---|---|
| Làm sản phẩm gì | [Brief](docs/nguon/Bep-Va-Ly-Project-Brief.md), [đặc tả](docs/dac-ta.md) |
| Màn hình | [docs/man-hinh.md](docs/man-hinh.md) |
| Kiến trúc, dữ liệu | [docs/kien-truc.md](docs/kien-truc.md), [docs/du-lieu-api.md](docs/du-lieu-api.md) |
| Vì sao chọn như vậy | [docs/quyet-dinh.md](docs/quyet-dinh.md) |
| Git, vòng phát triển, bàn giao | [docs/quy-trinh.md](docs/quy-trinh.md) |
| Bảo mật, sao lưu, rủi ro | [docs/van-hanh.md](docs/van-hanh.md) |
| Đang làm tới đâu | [docs/backlog.md](docs/backlog.md), [bàn giao](docs/ban-giao/HANDOFF.md) |
