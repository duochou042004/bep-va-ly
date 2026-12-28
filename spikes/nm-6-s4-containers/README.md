# S4: Cloudflare Containers

## Thử tại máy, không tốn tiền (NM-6)

`podman build -t localhost/bvl-api:nm6 .` ở gốc repo rồi `node spikes/nm-6-s4-containers/local.mjs`: đo image thật của API và đường mạng tới Cloudflare.

Chạy đủ đường Worker → Durable Object → container bằng `wrangler dev`, trong thư mục này. Bốn dòng đầu chỉ cần với Podman, vì Wrangler viết cho Docker:

```bash
podman system service -t 0 unix:///tmp/bvl-podman.sock &
node podman-socket.mjs /tmp/bvl-podman.sock /tmp/bvl-docker.sock &
echo 'unqualified-search-registries = ["docker.io"]' > /tmp/bvl-registries.conf
export CONTAINERS_REGISTRIES_CONF=/tmp/bvl-registries.conf DOCKER_HOST=unix:///tmp/bvl-docker.sock WRANGLER_DOCKER_BIN=$PWD/podman-for-wrangler.sh
node prepare.mjs
pnpm dlx wrangler@4.177.0 dev --port 18787 --var TOKEN:thu-tai-may
TOKEN=thu-tai-may node measure.mjs http://127.0.0.1:18787 4
```

Lệnh cuối chạy ở cửa sổ khác. Tại máy, các dòng về châu Á và Singapore đo mạng của máy này chứ không phải của Cloudflare, nên đạt hay HỎNG đều không có ý nghĩa. Chỉ xem số giây khởi động, thời gian tạo đơn và dòng WebSocket.

Mỗi lần chạy container, `wrangler dev` để lại một volume rỗng không tên. Xem bằng `podman volume ls --filter dangling=true`, rồi xóa đúng các volume vừa sinh ra bằng `podman volume rm <tên>`. Đừng dùng `volume prune`, vì có thể xóa cả volume của database phát triển.

## Chạy trên Cloudflare (NM-9)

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

Máy dùng Podman: đặt trước `WRANGLER_DOCKER_BIN=$PWD/podman-for-wrangler.sh`.

Dọn, làm ngay sau khi đo xong:

```bash
pnpm dlx wrangler@4.177.0 delete
pnpm dlx wrangler@4.177.0 containers list
pnpm dlx wrangler@4.177.0 containers images list
```

Còn `bvl-s4-thu` trong hai danh sách cuối thì xóa bằng `containers delete <ID>` và `containers images delete <tên>:<tag>`.
