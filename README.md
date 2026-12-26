# Bếp & Ly

Hệ thống bán hàng cho một quán cà phê nhỏ: quầy, màn hình pha chế, màn hình gọi số. Về sau thêm kiosk và web đặt trước.

**Trạng thái:** đang dựng nền móng, chưa có tính năng bán hàng.

## Bắt đầu trên máy mới

Cần có: Git, Node, pnpm, .NET 10 SDK, Docker hoặc Podman, `gh`, `glab`, `gitleaks`.

```bash
gh auth login   # bỏ qua nếu đã đăng nhập
git clone https://github.com/duochou042004/bep-va-ly.git
cd bep-va-ly
sh scripts/setup-clone.sh
```

Lệnh cuối bật hook Git, đặt email commit noreply cho riêng repo này, thêm remote GitLab và báo công cụ còn thiếu. Cách dựng ứng dụng sẽ được thêm ở NM-4.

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
