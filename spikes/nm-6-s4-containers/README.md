# S4: chạy thử trên Cloudflare Containers

**Chủ dự án phải đồng ý trước.** Tạo một Worker, một ứng dụng container và một image, đều tên `bvl-s4-thu`. Không đụng Worker khác trong tài khoản.

Chi phí: tài khoản phải có gói Workers Paid (5 USD/tháng). Phần đo dùng khoảng 5 giờ container `basic` (1 GiB, 4 GB đĩa): 5 trong 25 GiB-giờ, 20 trong 200 GB-giờ và tối đa 75 trong 375 vCPU-phút đã gồm trong gói, nên phần thêm là 0 nếu tài khoản chưa dùng container cho việc khác.

Chạy trong thư mục này:

```bash
node prepare.mjs
pnpm dlx wrangler@4.177.0 login
export TOKEN=$(openssl rand -hex 24)
pnpm dlx wrangler@4.177.0 deploy --var TOKEN:$TOKEN
node measure.mjs https://bvl-s4-thu.<tên miền con>.workers.dev 4
```

Máy dùng Podman: đặt trước `WRANGLER_DOCKER_BIN=$PWD/podman-for-wrangler.sh`. `wrangler dev` không chạy được với Podman không có quyền quản trị (lỗi `memory swappiness`), nhưng `deploy` không cần phần đó.

Dọn, làm ngay sau khi đo xong:

```bash
pnpm dlx wrangler@4.177.0 delete
pnpm dlx wrangler@4.177.0 containers list
pnpm dlx wrangler@4.177.0 containers images list
```

Còn `bvl-s4-thu` trong hai danh sách cuối thì xóa bằng `containers delete <ID>` và `containers images delete <tên>:<tag>`.
