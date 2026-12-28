// Đo S4. Dùng: TOKEN=... node measure.mjs <địa chỉ Worker> [số giờ giữ WebSocket, mặc định 4]
const [base, hours = "4"] = process.argv.slice(2);
const token = process.env.TOKEN;
if (!base || !token) throw new Error("Thiếu địa chỉ hoặc TOKEN");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const at = (path, object = "main") => `${base}${path}?token=${token}&object=${object}`;
const get = async (path, object) => {
  const r = await fetch(at(path, object));
  if (!r.ok) throw new Error(`${path}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.headers.get("content-type")?.includes("json") ? r.json() : r.text();
};
const ASIA = ["SG", "MY", "ID", "TH", "VN", "PH", "HK", "TW", "JP", "KR", "IN"];
const failures = [];
const expect = (name, ok, detail) => {
  console.log(`${ok ? "đạt" : "HỎNG"}: ${name} (${detail})`);
  if (!ok) failures.push(name);
};

// 1. Nơi chạy: 10 container mới, và 10 lần khởi động lại cùng một container
for (const [label, name] of [["10 container mới", (i) => `new-${i}`], ["khởi động lại 10 lần", () => "main"]]) {
  const seen = [];
  for (let i = 0; i < 10; i++) {
    await get("/destroy", name(i));
    const start = performance.now();
    const info = await get("/info", name(i));
    seen.push({ ...info, seconds: (performance.now() - start) / 1000 });
    if (name(i) !== "main") await get("/destroy", name(i));
  }
  const asia = seen.filter((x) => ASIA.includes(x.country)).length;
  expect(`${label}: 10/10 ở châu Á`, asia === 10, `${asia}/10: ${seen.map((x) => `${x.location}/${x.country} ${x.seconds.toFixed(1)}s`).join(", ")}`);
}

// 2. Tạo đơn
const times = [];
for (let i = 0; i < 205; i++) {
  const start = performance.now();
  const r = await fetch(at("/orders"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: crypto.randomUUID(), callNumber: `A${100 + i}` }) });
  const { answer } = await r.json();
  if (answer !== "CREATED") throw new Error(`Tạo đơn: ${answer}`);
  if (i >= 5) times.push(performance.now() - start); // bỏ 5 lần đầu để mở kết nối
}
times.sort((a, b) => a - b);
const sg = await get("/singapore");
expect("container cách database ở Singapore không quá 10 ms", sg.median <= 10, `${sg.median.toFixed(1)} ms`);
const p95 = times[Math.floor(times.length * 0.95)];
// Một đơn thật khoảng 8 lượt hỏi database theo docs/kien-truc.md, mục "Server nhận đơn"
const estimate = p95 + 8 * sg.median;
expect("tạo đơn p95 dưới 300 ms, đã cộng 8 lượt tới database ở Singapore", estimate < 300,
  `đo p50 ${times[100].toFixed(0)} ms, p95 ${p95.toFixed(0)} ms, container tới Singapore ${sg.median.toFixed(1)} ms, ước tính ${estimate.toFixed(0)} ms`);

// 3. WebSocket: giữ N giờ, hỏi mỗi 5 giây, giữa chừng cố ý giết container một lần
const end = Date.now() + Number(hours) * 3_600_000;
const kill = Date.now() + Number(hours) * 1_800_000;
let killed = false;
const drops = [];
let down = 0;
let longest = 0;
while (Date.now() < end) {
  const opened = Date.now();
  await new Promise((done) => {
    const ws = new WebSocket(at("/ws").replace(/^http/, "ws"));
    let last = Date.now();
    let first = true;
    let over = false;
    const timer = setInterval(() => {
      if (Date.now() - last > 12_000 || Date.now() > end) return finish("im lặng"), ws.close();
      if (ws.readyState === 1) ws.send("ping");
      if (!killed && Date.now() > kill) killed = true, get("/destroy").catch(() => {});
    }, 5000);
    const finish = (why) => {
      if (over) return;
      over = true;
      clearInterval(timer);
      if (Date.now() < end) {
        longest = Math.max(longest, first ? 0 : Date.now() - opened);
        if (!down) down = why === "im lặng" ? last : Date.now(), drops.push({ at: new Date().toISOString(), why, forced: killed && !drops.some((d) => d.forced) });
      } else longest = Math.max(longest, Date.now() - opened);
      done();
    };
    ws.onmessage = () => {
      last = Date.now();
      if (first && down) drops.at(-1).seconds = (Date.now() - down) / 1000, console.log("nối lại", JSON.stringify(drops.at(-1))), (down = 0);
      first = false;
    };
    ws.onclose = (e) => finish(`đóng ${e.code}`);
    ws.onerror = () => {};
  });
  await sleep(500);
}
expect(`WebSocket ${hours} giờ: mọi lần đứt đều nối lại dưới 10 giây`, killed && drops.every((d) => d.seconds < 10),
  `đứt ${drops.length} lần (1 lần cố ý), chậm nhất ${Math.max(0, ...drops.map((d) => d.seconds ?? Infinity)).toFixed(1)} s, đoạn liền dài nhất ${(longest / 60_000).toFixed(0)} phút`);
await get("/destroy");
console.log(failures.length ? "HỎNG: S4" : "ĐẠT: S4");
process.exit(failures.length ? 1 : 0);
