// S3: trang HTTPS gọi chương trình in ở localhost, trên Chrome thật đang cài trong máy.
// Dùng: node spikes/nm-6-s3-localhost/run.mjs   (Linux, cần google-chrome, Xvfb, xdotool, openssl, certutil)
// Chạy trong không gian mạng riêng: trang nằm ở IP công khai 1.2.3.4 giả lập nên Chrome áp đúng luật thật, không cờ nới lỏng.
// "Mất mạng" là tắt hẳn card mạng đó. Không đụng mạng, hồ sơ Chrome hay kho chứng chỉ của máy.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer as createHttp } from "node:http";
import { createServer as createHttps } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

if (!process.env.S3_INSIDE) {
  const r = spawnSync("unshare", ["--map-current-user", "--keep-caps", "-n", "-m", process.execPath, fileURLToPath(import.meta.url), ...process.argv.slice(2)],
    { stdio: "inherit", env: { ...process.env, S3_INSIDE: "1" } });
  process.exit(r.status ?? 1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sh = (cmd, ...args) => execFileSync(cmd, args, { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
const dir = mkdtempSync(join(tmpdir(), "bvl-s3-"));
const file = (n) => join(dir, n);
const ORIGIN = "https://pos.test:8443";
const AGENT = "http://127.0.0.1:9101";
const failures = [];
const expect = (name, ok, detail = "") => {
  console.log(`${ok ? "đạt" : "HỎNG"}: ${name}${detail === "" ? "" : ` (${detail})`}`);
  if (!ok) failures.push(name);
};

sh("ip", "link", "set", "lo", "up");
sh("ip", "link", "add", "d0", "type", "dummy");
sh("ip", "addr", "add", "1.2.3.4/24", "dev", "d0");
sh("ip", "link", "set", "d0", "up");
sh("ip", "route", "add", "default", "dev", "d0");

// Chứng chỉ thử trong HOME tạm
sh("openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", file("ca.key"), "-out", file("ca.crt"), "-days", "2", "-subj", "/CN=S3 test CA");
writeFileSync(file("ext"), "subjectAltName=DNS:pos.test\nbasicConstraints=CA:FALSE\n");
sh("openssl", "req", "-newkey", "rsa:2048", "-nodes", "-keyout", file("tls.key"), "-out", file("tls.csr"), "-subj", "/CN=pos.test");
sh("openssl", "x509", "-req", "-in", file("tls.csr"), "-CA", file("ca.crt"), "-CAkey", file("ca.key"), "-CAcreateserial", "-days", "2", "-extfile", file("ext"), "-out", file("tls.crt"));
for (const store of [".pki/nssdb", ".local/share/pki/nssdb"]) {
  mkdirSync(file(store), { recursive: true });
  sh("certutil", "-d", `sql:${file(store)}`, "-N", "--empty-password");
  sh("certutil", "-d", `sql:${file(store)}`, "-A", "-t", "C,,", "-n", "s3", "-i", file("ca.crt"));
}

const PAGE = `<!doctype html><meta charset="utf-8"><title>POS</title><h1>POS thử</h1><script>
navigator.serviceWorker.register("/sw.js");
const body = () => new Uint8Array(70000).map((_, i) => i % 251); // cỡ một phiếu ảnh ở S2
window.print80 = async (path = "/tickets") => {
  const start = performance.now();
  try {
    const r = await fetch("${AGENT}" + path, { method: "POST", body: body(), signal: AbortSignal.timeout(20000) });
    return { ok: r.ok, ms: Math.round(performance.now() - start) };
  } catch (e) { return { ok: false, error: String(e), ms: Math.round(performance.now() - start) }; }
};
window.permission = async () => (await navigator.permissions.query({ name: "loopback-network" })).state;
window.fromWorker = async () => {
  const sw = (await navigator.serviceWorker.ready).active;
  return new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = (e) => ok(e.data); sw.postMessage("", [c.port2]); });
};
</script>`;
const WORKER = `
self.addEventListener("install", (e) => e.waitUntil(caches.open("v1").then((c) => c.add("/")).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(clients.claim()));
self.addEventListener("fetch", (e) => { if (new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request))); });
self.addEventListener("message", (e) => fetch("${AGENT}/health").then((r) => e.ports[0].postMessage("gọi được"), (x) => e.ports[0].postMessage("bị chặn: " + x)));`;
let served = 0;
const web = createHttps({ key: sh("cat", file("tls.key")), cert: sh("cat", file("tls.crt")) }, (req, res) => {
  served++;
  const js = req.url === "/sw.js";
  res.writeHead(200, { "content-type": js ? "text/javascript" : "text/html" }).end(js ? WORKER : PAGE);
});
await new Promise((r) => web.listen(8443, "1.2.3.4", r));

// Chương trình in giả: chỉ nhận từ đúng trang POS
const received = [];
const agent = createHttp(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (req.headers.origin !== ORIGIN) return res.writeHead(403).end();
  if (req.method === "POST") received.push(Buffer.concat(chunks).length);
  res.writeHead(200, { "access-control-allow-origin": ORIGIN }).end("{}");
});
await new Promise((r) => agent.listen(9101, "127.0.0.1", r));

const xvfb = spawn("Xvfb", [":97", "-screen", "0", "1000x700x24", "-nolisten", "tcp"], { stdio: "ignore" });
await sleep(1500);
const env = { ...process.env, HOME: dir, XDG_DATA_HOME: file(".local/share"), XDG_CONFIG_HOME: file(".config"), DISPLAY: ":97" };
delete env.WAYLAND_DISPLAY;
delete env.DBUS_SESSION_BUS_ADDRESS;
let chrome;
async function open(profile) {
  chrome = spawn("setpriv", ["--ambient-caps=-all", "--inh-caps=-all", "google-chrome", "--no-first-run", "--no-default-browser-check", "--ozone-platform=x11",
    "--password-store=basic", "--window-position=0,0", "--window-size=1000,700", "--remote-debugging-port=0", `--user-data-dir=${file(profile)}`,
    "--host-resolver-rules=MAP pos.test 1.2.3.4", "about:blank"], { env, stdio: ["ignore", "ignore", "pipe"] });
  const ws = await new Promise((ok, fail) => {
    let log = "";
    chrome.once("exit", () => fail(new Error(`Chrome dừng: ${log}`)));
    chrome.stderr.on("data", (d) => {
      log += d;
      const m = log.match(/listening on (ws:\S+)/);
      if (m) ok(m[1]);
    });
  });
  const browser = await chromium.connectOverCDP(ws);
  const page = browser.contexts()[0].pages()[0];
  await page.goto(ORIGIN);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => 0));
  return { browser, page };
}
async function close(signal) {
  const gone = new Promise((r) => chrome.once("exit", r));
  chrome.kill(signal);
  await gone;
  await sleep(500);
}
const shot = (name) => spawnSync("import", ["-window", "root", join(process.env.S3_SHOTS ?? dir, `${name}.png`)], { env });

try {
  console.log(sh("google-chrome", "--version").trim());
  // 1. Lần đầu: Chrome hỏi, bấm Cho phép
  let { page } = await open("profile");
  expect("trước khi hỏi: chưa có quyền", (await page.evaluate(() => permission())) === "prompt");
  const worker = await page.evaluate(() => fromWorker());
  expect("service worker không tự gọi được localhost khi chưa có quyền", worker.startsWith("bị chặn"), worker);
  const first = page.evaluate(() => print80());
  await sleep(2500);
  shot("s3-hoi-quyen");
  expect("lệnh in đang chờ người bấm, chương trình in chưa nhận gì", received.length === 0);
  spawnSync("xdotool", ["mousemove", ...(process.env.S3_ALLOW ?? "385 217").split(" "), "click", "1"], { env });
  const r1 = await Promise.race([first, sleep(8000).then(() => ({ ok: false, error: "không có trả lời" }))]);
  shot("s3-sau-khi-bam");
  expect("bấm Cho phép thì in được ngay", r1.ok && received[0] === 70000, JSON.stringify(r1));

  // Không bấm gì nữa. Nếu Chrome hỏi lại thì lệnh in treo quá 3 giây và tính là hỏng
  const quiet = async (name, p, n = 5) => {
    const before = received.length;
    const rs = await Promise.race([p.evaluate(async (k) => { const a = []; for (let i = 0; i < k; i++) a.push(await print80()); return a; }, n), sleep(3000).then(() => null)]);
    expect(name, rs?.every((r) => r.ok) && received.length === before + n && (await p.evaluate(() => permission())) === "granted", rs ? `${n} phiếu, chậm nhất ${Math.max(...rs.map((r) => r.ms))} ms` : "bị hỏi lại hoặc treo");
  };
  await quiet("in tiếp không bị hỏi lại", page);
  await page.reload();
  await quiet("tải lại trang, không bị hỏi lại", page);
  const allowed = await page.evaluate(() => fromWorker());
  expect("trang đã được cấp quyền thì service worker cũng gọi được", allowed === "gọi được", allowed);

  // 2. Mở lại Chrome
  await close("SIGTERM");
  ({ page } = await open("profile"));
  await quiet("tắt mở lại Chrome, không bị hỏi lại", page);
  await close("SIGKILL");
  ({ page } = await open("profile"));
  await quiet("Chrome bị tắt đột ngột rồi mở lại, không bị hỏi lại", page);

  // 3. Mất mạng hẳn
  sh("ip", "link", "set", "d0", "down");
  web.closeAllConnections();
  await new Promise((r) => web.close(r));
  const servedBefore = served;
  await sleep(1000);
  await quiet("mất mạng, trang đang mở vẫn in được", page);
  await page.reload();
  await quiet("mất mạng, tải lại trang vẫn in được", page);
  await close("SIGKILL");
  ({ page } = await open("profile"));
  expect("mất mạng thật: trình duyệt báo ngoại tuyến, trang lấy từ service worker", served === servedBefore && !(await page.evaluate(() => navigator.onLine)));
  await quiet("mất mạng, mở lại Chrome vẫn in được", page);

  // 4. Chương trình in tắt thì POS biết ngay
  agent.closeAllConnections();
  await new Promise((r) => agent.close(r));
  const dead = await page.evaluate(() => print80());
  expect("chương trình in tắt: báo lỗi dưới 1 giây, không treo", !dead.ok && dead.ms < 1000, `${dead.ms} ms`);
  await close("SIGTERM");

  // 5. Phương án dự phòng trong bảng rủi ro: cấp quyền bằng chính sách, hồ sơ Chrome mới, không ai bấm gì
  if (existsSync("/etc/opt")) {
    await new Promise((r) => agent.listen(9101, "127.0.0.1", r));
    await new Promise((r) => web.listen(8443, "0.0.0.0", r));
    sh("ip", "link", "set", "d0", "up");
    sh("ip", "route", "add", "default", "dev", "d0");
    sh("mount", "-t", "tmpfs", "tmpfs", "/etc/opt"); // chỉ thấy trong không gian riêng này
    mkdirSync("/etc/opt/chrome/policies/managed", { recursive: true });
    writeFileSync("/etc/opt/chrome/policies/managed/s3.json", JSON.stringify({ LoopbackNetworkAllowedForUrls: [ORIGIN] }));
    ({ page } = await open("policy"));
    await quiet("chính sách LoopbackNetworkAllowedForUrls: hồ sơ mới in được, không hỏi", page);
    await close("SIGTERM");
  }
} finally {
  if (chrome?.exitCode === null) chrome.kill("SIGKILL");
  xvfb.kill();
  web.close();
  agent.close();
  await sleep(500);
  rmSync(dir, { recursive: true, force: true });
}
console.log(failures.length ? "HỎNG: S3" : "ĐẠT: S3");
process.exit(failures.length ? 1 : 0);
