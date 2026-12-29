<div align="center">

# ☕ Bếp & Ly

**Hệ thống bán hàng cho một quán cà phê nhỏ**<br>
Khách order tại quầy, người pha thấy đơn ngay, TV gọi số mời lấy món.

[![CI của PR gần nhất](https://img.shields.io/github/actions/workflow/status/duochou042004/bep-va-ly/ci.yml?event=pull_request&style=flat-square&logo=githubactions&logoColor=white&label=CI%20c%E1%BB%A7a%20PR%20g%E1%BA%A7n%20nh%E1%BA%A5t)](https://github.com/duochou042004/bep-va-ly/actions/workflows/ci.yml)
[![Commit gần nhất](https://img.shields.io/github/last-commit/duochou042004/bep-va-ly/develop?style=flat-square&label=commit&color=2a3899)](https://github.com/duochou042004/bep-va-ly/commits/develop)
[![Trạng thái: đang dựng nền móng](https://img.shields.io/badge/tr%E1%BA%A1ng%20th%C3%A1i-%C4%91ang%20d%E1%BB%B1ng%20n%E1%BB%81n%20m%C3%B3ng-f6c63c?style=flat-square)](docs/backlog.md)

![.NET SDK](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fduochou042004%2Fbep-va-ly%2Fdevelop%2Fglobal.json&query=%24.sdk.version&style=flat-square&logo=dotnet&logoColor=white&label=.NET%20SDK&color=512bd4)
![Astro](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fduochou042004%2Fbep-va-ly%2Fdevelop%2Fapps%2Fweb%2Fpackage.json&query=%24.dependencies.astro&style=flat-square&logo=astro&logoColor=white&label=Astro&color=bc52ee)
![React](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fduochou042004%2Fbep-va-ly%2Fdevelop%2Fapps%2Fweb%2Fpackage.json&query=%24.dependencies.react&style=flat-square&logo=react&logoColor=white&label=React&color=087ea4)
![TypeScript](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fduochou042004%2Fbep-va-ly%2Fdevelop%2Fpackage.json&query=%24.devDependencies.typescript&style=flat-square&logo=typescript&logoColor=white&label=TypeScript&color=3178c6)
![PostgreSQL](https://img.shields.io/badge/dynamic/regex?url=https%3A%2F%2Fraw.githubusercontent.com%2Fduochou042004%2Fbep-va-ly%2Fdevelop%2Fcompose.yaml&search=postgres%3A(%5B0-9.%5D%2B)&replace=%241&style=flat-square&logo=postgresql&logoColor=white&label=PostgreSQL&color=4169e1)

[Bắt đầu](#bắt-đầu-trên-máy-mới) · [Khi gặp lỗi](#khi-gặp-lỗi) · [Tài liệu](#tài-liệu) · [Đang làm tới đâu](docs/backlog.md)

<img src="docs/bang-chung/NM-2/co-don.png" alt="Bản phác ba màn hình: bán hàng với đơn A15, pha chế với sáu đơn đang làm, và màn hình gọi số" width="900">

<sub>Bản phác bấm thử ở NM-2: bán hàng, pha chế, gọi số. Phần nhìn chưa phải bản cuối.</sub>

</div>

> [!NOTE]
> Đang dựng nền móng, **chưa có tính năng bán hàng**. Phần dưới mô tả thứ sẽ làm trong giai đoạn 1. Về sau thêm kiosk và web đặt trước.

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

<details>
<summary><b>Xem màn hình khi mất mạng</b></summary>
<br>
<img src="docs/bang-chung/NM-2/mat-mang.png" alt="Bản phác khi mất mạng: quầy chỉ nhận tiền mặt, màn hình pha chế và gọi số báo số có thể đã cũ" width="900">
</details>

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

Mở http://127.0.0.1:4321, mong đợi hai dòng "Đã nối, <giờ>" và "Xin chào từ máy chủ". `pnpm dev` tự tạo bảng và nạp menu mẫu. Chưa có màn hình nào hiện menu, muốn xem dữ liệu thì mở http://127.0.0.1:4321/api/dev/devices/dev-pos-a để nhận máy mẫu, rồi http://127.0.0.1:4321/api/menu.

Sửa code là trang tự cập nhật. Dừng bằng Ctrl+C, dòng "Failed" lúc dừng là bình thường. PostgreSQL vẫn chạy nền, tắt bằng `docker compose stop`.

**4. Chạy mọi kiểm tra:**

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
