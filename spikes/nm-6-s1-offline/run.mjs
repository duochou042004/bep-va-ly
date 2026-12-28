// S1: bán 200 đơn trên Chromium thật, IndexedDB thật, PostgreSQL thật, mạng hỏng ngẫu nhiên và trình duyệt bị giết giữa chừng.
// Dùng: node spikes/nm-6-s1-offline/run.mjs [hạt giống] [new-id | old-rule]
// Tham số thứ hai cố tình làm hỏng POS, để biết phép thử có bắt được lỗi không.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const ORDERS = 200;
const seed = Number(process.argv[2] ?? 1);
const broken = process.argv[3] ?? "";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let s = seed * 2654435761;
const random = () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (a, b) => a + random() * (b - a);
const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8").normalize("NFC");

// --- PostgreSQL: bảng từ docs/du-lieu-api.md, hàm sell và dữ liệu mẫu từ thử nghiệm NM-3 ---
const engine = ["docker", "podman"].find((c) => spawnSync(c, ["info"], { stdio: "ignore" }).status === 0);
if (!engine) throw new Error("Cần Docker hoặc Podman đang chạy");
const box = `bvl-s1-${process.pid}`;
const psql = ["exec", "-i", box, "psql", "-U", "postgres", "-qAtX", "-v", "ON_ERROR_STOP=1"];
const query = (sql, vars = {}) =>
  new Promise((ok, fail) => {
    const p = spawn(engine, [...psql, ...Object.entries(vars).flatMap(([k, v]) => ["-v", `${k}=${v}`])]);
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code ? fail(new Error(err)) : ok(out.trim())));
    p.stdin.end(`set role bvl_app; ${sql}`);
  });

// --- Mạng hỏng ---
const link = { pos: null, kds: null }; // null là thông, "reset" hoặc "hang" là đứt
const faults = { cutByOutage: 0, requestLost: 0, responseLost: 0, requestLate: 0, responseLate: 0, error500: 0, outages: 0 };
let faulty = false; // bật sau phần tình huống ép sẵn
let forced = false; // mọi phản hồi tạo đơn đều mất, máy in ra phiếu sau đúng 5 giây
async function outages() {
  while (faulty) {
    await sleep(between(4000, 15_000));
    const kind = random() < 0.5 ? "reset" : "hang";
    const who = [["pos"], ["kds"], ["pos", "kds"]][Math.floor(random() * 3)];
    if (!faulty) break;
    for (const w of who) link[w] = kind;
    faults.outages++;
    await sleep(between(2000, 25_000));
    for (const w of who) link[w] = null;
  }
}
const lose = (res, how) => (how === "reset" ? res.destroy() : undefined); // "hang": không bao giờ trả lời

async function handle(who, path, body) {
  if (path === "orders") {
    const answer = await query(
      "select sell(:'id'::uuid, :'num', 29000, 'cash', u(71), :'offline'::boolean, :'ticket'::boolean);",
      { id: body.id, num: body.callNumber, offline: body.soldOffline, ticket: body.ticketPrinted },
    );
    return ["CREATED", "EXISTING"].includes(answer) ? [200, { answer }] : [409, { code: answer }];
  }
  if (path === "active")
    return [200, JSON.parse(await query(`select coalesce(json_agg(json_build_object('id', id, 'confirmed', confirmed_at is not null,
      'ageMs', extract(epoch from now() - sold_at) * 1000)), '[]') from orders where status = 'in_progress'`))];
  const set = path === "confirmation"
    ? "update orders set confirmed_at = now(), confirmed_by = :'who' where id = :'id' and status = 'in_progress' and confirmed_at is null;"
    : "update orders set status = 'ready', ready_at = now() where id = :'id' and status = 'in_progress' and confirmed_at is not null;";
  await query(set, { id: body.id, who });
  return [200, {}];
}

async function faultyApi(res, who, path, body) {
  if (forced && path === "orders") return await handle(who, path, body), faults.responseLost++, lose(res, "hang");
  if (link[who]) return faults.cutByOutage++, lose(res, link[who]);
  const dice = faulty ? random() : 1;
  const how = random() < 0.5 ? "reset" : "hang";
  await sleep(between(0, 300));
  if (dice < 0.06) return faults.requestLost++, lose(res, how);
  if (dice < 0.1) faults.requestLate++, await sleep(between(3500, 9000)); // tới server sau khi POS đã bỏ cuộc
  const [status, data] = await handle(who, path, body);
  if (dice >= 0.1 && dice < 0.2) return faults.responseLost++, lose(res, how);
  if (dice >= 0.2 && dice < 0.23) return faults.error500++, res.writeHead(502).end("<h1>Bad gateway</h1>");
  if (dice >= 0.23 && dice < 0.27) faults.responseLate++, await sleep(between(2500, 5000));
  if (link[who]) return faults.cutByOutage++, lose(res, link[who]);
  res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(data));
}

// --- Thế giới thật trong quán: giấy, lời nói, món đã pha. Không đi qua mạng ---
const sold = new Map();
const strips = new Set();
const told = new Set();
const made = {};
const printing = new Map();
const unexpected = [];
const count = { stripsPrinted: 0, printerFailed: 0, toldByVoice: 0, pressedNoTicket: 0 };
const make = (id, path) => (made[id] ??= []).push(path);
const real = {
  sold: (o) => void sold.set(o.id, o.callNumber),
  unexpected: (x) => void unexpected.push(x),
  state: () => ({ strips: [...strips], made, told: [...told] }),
  make: ({ id, path }) => make(id, path),
  pressed: () => count.pressedNoTicket++,
  async print({ id }) {
    const sure = forced;
    const job = sleep(sure ? 5000 : between(300, 4000)).then(() => {
      if (!sure && random() < 0.08) return count.printerFailed++, false;
      count.stripsPrinted++;
      strips.add(id);
      return true;
    });
    printing.set(id, job);
    return { ok: await job };
  },
  // Nhân viên nhìn máy in, và hỏi quầy pha. Đã được hỏi thì quầy pha biết phiếu sắp ra, không bấm "Không có phiếu"
  async ask({ id, askMade }) {
    await printing.get(id);
    if (askMade && !made[id]) told.add(id);
    return { printed: strips.has(id), made: !!made[id] };
  },
  tell: ({ id }) => (count.toldByVoice++, make(id, "ticket")),
  waitForKds: ({ id }) => told.delete(id),
};

const server = createServer(async (req, res) => {
  const [, zone, a, b] = new URL(req.url, "http://x").pathname.split("/");
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = raw ? JSON.parse(raw) : {};
  try {
    if (zone === "world") res.end(JSON.stringify((await real[a](body)) ?? {}));
    else if (zone === "api") await faultyApi(res, a, b, body);
    else if (zone.endsWith(".js")) res.writeHead(200, { "content-type": "text/javascript" }).end(read(zone));
    else res.writeHead(200, { "content-type": "text/html" }).end(`<!doctype html><title>${zone}</title><script type="module" src="/${zone}.js"></script>`);
  } catch (e) {
    unexpected.push(String(e));
    res.destroy();
  }
});

// --- Trình duyệt tự khởi động, để giết được bằng SIGKILL đúng tiến trình của mình ---
const profile = mkdtempSync(join(tmpdir(), "bvl-s1-"));
let chrome;
let page;
const url = () => `http://127.0.0.1:${server.address().port}`;
async function startPos() {
  chrome = spawn(chromium.executablePath(), ["--headless", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"],
    { detached: true, stdio: ["ignore", "ignore", "pipe"] });
  const ws = await new Promise((ok) => {
    let log = "";
    chrome.stderr.on("data", (d) => {
      log += d;
      const m = log.match(/listening on (ws:\S+)/);
      if (m) ok(m[1]);
    });
  });
  const browser = await chromium.connectOverCDP(ws);
  page = await browser.contexts()[0].newPage();
  await page.goto(`${url()}/pos?break=${broken}`);
  await page.waitForFunction(() => window.pos);
}
const killPos = async () => {
  const gone = new Promise((r) => chrome.once("exit", r));
  process.kill(-chrome.pid, "SIGKILL");
  await gone;
};

const crashes = { killed: 0, reloaded: 0, kdsReloaded: 0 };
let kdsBrowser;
const failures = [];
const expect = (name, ok, detail = "") => {
  console.log(`${ok ? "đạt" : "HỎNG"}: ${name}${detail === "" ? "" : ` (${detail})`}`);
  if (!ok) failures.push(name);
};
const started = Date.now();
try {
  execFileSync(engine, ["run", "-d", "--rm", "--name", box, "--tmpfs", "/var/lib/postgresql", "-e", "POSTGRES_HOST_AUTH_METHOD=trust",
    "docker.io/library/postgres:18.7-trixie"], { stdio: "ignore" });
  for (let i = 0; spawnSync(engine, ["exec", box, "pg_isready", "-h", "127.0.0.1"], { stdio: "ignore" }).status !== 0; i++) {
    if (i > 60) throw new Error("PostgreSQL không khởi động được");
    await sleep(500);
  }
  const tables = [...read("../../docs/du-lieu-api.md").matchAll(/^```sql\n([\s\S]*?)^```/gm)].map((m) => m[1]).join("\n");
  const sell = read("../nm-3-du-lieu/tinh-huong.sql").split("-- Mọi thứ từ đây chạy bằng tài khoản của ứng dụng")[0];
  execFileSync(engine, psql, { input: `${tables}\n${sell}\ngrant usage on schema public to bvl_app;`, stdio: ["pipe", "ignore", "pipe"] });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  kdsBrowser = await chromium.launch();
  const kds = await kdsBrowser.newPage();
  await kds.goto(`${url()}/kds`);
  await startPos();

  // Tình huống ép sẵn, 3 lần: mất phản hồi, máy tắt khi đơn còn sending, mở lại ngay, phiếu ra sau mốc 10 giây.
  // Luật cũ in mà không hỏi, nên quầy pha làm theo cả nút "Không có phiếu" lẫn phiếu (QD-37)
  forced = true;
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => window.pos.sell());
    await sleep(1000);
    await killPos();
    crashes.killed++;
    await sleep(2500);
    await startPos();
    await sleep(10_000);
  }
  forced = false;
  const forcedTwice = Object.values(made).filter((p) => p.length > 1).length;

  faulty = true;
  outages();

  let n = 0;
  while (n < ORDERS) {
    await page.evaluate(() => window.pos.sell());
    n = await page.evaluate(() => window.pos.sold());
    const dice = random();
    if (dice < 0.05) {
      await sleep(between(0, 7000)); // chết ở bước nào cũng có thể
      await killPos();
      crashes.killed++;
      await sleep(between(0, 9000));
      await startPos();
    } else if (dice < 0.1) {
      await sleep(between(0, 7000));
      await page.reload();
      await page.waitForFunction(() => window.pos);
      crashes.reloaded++;
    } else if (dice < 0.13) {
      await kds.reload();
      crashes.kdsReloaded++;
    }
    await sleep(between(200, 1500));
  }
  const waiting = (await page.evaluate(() => window.pos.pending())).length;

  // Mạng tốt lại: hàng đợi phải tự về 0 và mọi đơn phải được pha
  faulty = false;
  link.pos = link.kds = null;
  const healed = Date.now();
  let pending = [];
  do {
    await sleep(500);
    link.pos = link.kds = null;
    pending = await page.evaluate(() => window.pos.pending());
  } while ((pending.length || Object.keys(made).length < ORDERS) && Date.now() - healed < 90_000);
  const drained = Date.now() - healed;
  await sleep(12_000); // quá mốc 10 giây, để lộ đơn bị pha lần hai

  const rows = JSON.parse(await query(`select json_agg(json_build_object('id', o.id, 'num', call_number, 'status', status, 'flags', review_flags,
    'ticket', offline_ticket_at is not null, 'by', o.confirmed_by, 'paid', p.amount)) from orders o left join payments p on p.order_id = o.id`));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const numbers = new Set(rows.map((r) => r.num));
  const paths = Object.values(made);
  const paidTotal = rows.reduce((t, r) => t + (r.paid ?? 0), 0);
  console.log(JSON.stringify({ seed, broken, faults, crashes, ...count, waitingWhenHealed: waiting, drainMs: drained, minutes: +((Date.now() - started) / 60_000).toFixed(1) }));
  expect("hàng đợi về 0", !pending.length, pending.join());
  expect(`đủ ${ORDERS} đơn, không thừa`, rows.length === ORDERS, rows.length);
  expect("số gọi A01 đến A200, mỗi số một đơn", numbers.size === ORDERS && Array.from({ length: ORDERS }, (_, i) => `A${String(i + 1).padStart(2, "0")}`).every((x) => numbers.has(x)));
  expect("mọi đơn đã bán có trên server, đúng số gọi", [...sold].every(([id, num]) => byId.get(id)?.num === num), sold.size);
  expect("mỗi đơn một khoản tiền, tổng đúng", paidTotal === ORDERS * 29_000, paidTotal);
  expect("không đơn nào bị gắn dấu xem lại", rows.every((r) => !r.flags.length));
  expect("tình huống ép sẵn: không đơn nào pha hai lần", !forcedTwice, `${forcedTwice}/3`);
  expect("mỗi đơn được pha đúng một lần", paths.length === ORDERS && paths.every((p) => p.length === 1),
    `phiếu ${paths.filter((p) => p.includes("ticket")).length}, KDS ${paths.filter((p) => p.includes("kds")).length}, hai lần ${paths.filter((p) => p.length > 1).length}, bỏ sót ${rows.filter((r) => !made[r.id]).length}`);
  expect("đơn pha theo phiếu không bao giờ được POS xác nhận cho KDS", rows.every((r) => !(r.ticket && r.by === "pos")));
  expect("không có lỗi lạ", !unexpected.length, unexpected.slice(0, 3).map((x) => JSON.stringify(x)).join());
} finally {
  faulty = false;
  await kdsBrowser?.close();
  if (chrome) await killPos().catch(() => {});
  server.closeAllConnections();
  server.close();
  spawnSync(engine, ["rm", "-f", box], { stdio: "ignore" });
  rmSync(profile, { recursive: true, force: true });
}
console.log(failures.length ? `HỎNG: S1, hạt giống ${seed}` : `ĐẠT: S1, hạt giống ${seed}`);
process.exit(failures.length ? 1 : 0);
