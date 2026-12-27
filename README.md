# Bếp & Ly

Hệ thống bán hàng cho một quán cà phê nhỏ: quầy, màn hình pha chế, màn hình gọi số. Về sau thêm kiosk và web đặt trước.

**Trạng thái:** đang dựng nền móng, chưa có tính năng bán hàng.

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

Mở http://127.0.0.1:4321, mong đợi hai dòng "Đã nối, <giờ>" và "Xin chào từ máy chủ". Sửa code là trang tự cập nhật. Dừng bằng Ctrl+C, dòng "Failed" lúc dừng là bình thường. PostgreSQL vẫn chạy nền, tắt bằng `docker compose stop`.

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
