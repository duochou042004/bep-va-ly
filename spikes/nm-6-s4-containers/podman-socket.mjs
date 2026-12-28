// Chỉ để `wrangler dev` chạy được với Podman không có quyền quản trị: bỏ MemorySwappiness, thứ cgroup v2 không nhận.
// Dùng: node podman-socket.mjs <socket của podman> <socket mới>, rồi đặt DOCKER_HOST=unix://<socket mới>
import http from "node:http";
import net from "node:net";
const [target, listen] = process.argv.slice(2);
http.createServer(async (req, res) => {
  const chunks = [];
  const create = req.method === "POST" && req.url.includes("/containers/create");
  const headers = { ...req.headers };
  if (create) {
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks));
    delete body.HostConfig?.MemorySwappiness;
    chunks.splice(0, chunks.length, Buffer.from(JSON.stringify(body)));
    headers["content-length"] = chunks[0].length;
    delete headers["transfer-encoding"];
  }
  const out = http.request({ socketPath: target, path: req.url, method: req.method, headers }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  out.on("error", () => res.destroy());
  if (create) out.end(chunks[0]);
  else req.pipe(out);
}).on("upgrade", (req, socket, head) => {
  const up = net.connect(target, () => {
    up.write(`${req.method} ${req.url} HTTP/1.1\r\n${Object.entries(req.headers).map(([k, v]) => `${k}: ${v}\r\n`).join("")}\r\n`);
    up.write(head);
    up.pipe(socket).pipe(up);
  });
  up.on("error", () => socket.destroy());
  socket.on("error", () => up.destroy());
}).listen(listen);
