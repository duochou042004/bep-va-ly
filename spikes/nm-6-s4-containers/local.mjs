// Phần của S4 đo được mà không tốn tiền: image thật của API trong cỡ container `basic`, và đường từ mạng này tới Cloudflare.
// Dùng: node spikes/nm-6-s4-containers/local.mjs   (cần image dựng bằng: podman build -t localhost/bvl-api:nm6 .)
import { execFileSync } from "node:child_process";
const run = (...a) => execFileSync("podman", a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stats = (a) => {
  a.sort((x, y) => x - y);
  return `p50 ${a[Math.floor(a.length / 2)].toFixed(0)} ms, p95 ${a[Math.floor(a.length * 0.95)].toFixed(0)} ms, chậm nhất ${a.at(-1).toFixed(0)} ms`;
};
const time = async (url, n) => {
  const out = [];
  for (let i = 0; i < n + 5; i++) {
    const t = performance.now();
    const r = await fetch(url);
    await r.text();
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    if (i >= 5) out.push(performance.now() - t);
  }
  return out;
};
const pod = `bvl-s4-${process.pid}`;
try {
  run("pod", "create", "--name", pod, "-p", "127.0.0.1:18090:8080");
  run("run", "-d", "--pod", pod, "--name", `${pod}-db`, "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "--tmpfs", "/var/lib/postgresql", "docker.io/library/postgres:18.7-trixie");
  await sleep(6000);
  const starts = [];
  for (let i = 0; i < 10; i++) {
    const t = performance.now();
    run("run", "-d", "--pod", pod, "--name", `${pod}-api`, "--memory", "1g", "--cpus", "0.25", "-e", "ConnectionStrings__Default=Host=127.0.0.1;Username=postgres;Database=postgres", "localhost/bvl-api:nm6");
    while (!(await fetch("http://127.0.0.1:18090/api/health").then((r) => r.ok, () => false))) await sleep(50);
    starts.push(performance.now() - t);
    if (i < 9) run("rm", "-f", "-t", "0", `${pod}-api`);
  }
  console.log(`API thật, 1 GiB, 1/4 vCPU, 10 lần khởi động tới khi trả lời: ${stats(starts)}`);
  console.log(`GET /api/health: ${stats(await time("http://127.0.0.1:18090/api/health", 200))}`);
  console.log(`Bộ nhớ API: ${run("stats", "--no-stream", "--format", "{{.MemUsage}}", `${pod}-api`)}`);
} finally {
  try { run("pod", "rm", "-f", "-t", "0", pod); } catch {}
}
const trace = await (await fetch("https://www.cloudflare.com/cdn-cgi/trace")).text();
console.log(`Mạng này vào Cloudflare ở ${trace.match(/colo=(\w+)/)[1]}: ${stats(await time("https://www.cloudflare.com/cdn-cgi/trace", 200))}`);
