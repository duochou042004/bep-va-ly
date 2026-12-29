// POS thử nghiệm: đúng năm bước của hàng đợi trong docs/kien-truc.md, mục "Dữ liệu trên máy bán hàng".
// Dùng một lần, không chép sang sản phẩm.
const BREAK = new URLSearchParams(location.search).get("break");
const world = (what, body) =>
  fetch(`/world/${what}`, { method: "POST", body: JSON.stringify(body ?? {}) }).then((r) => r.json());

const db = await new Promise((ok, fail) => {
  const r = indexedDB.open("pos", 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore("counter");
    r.result.createObjectStore("outbox", { keyPath: "id" });
  };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fail(r.error);
});
const tx = (mode, work) =>
  new Promise((ok, fail) => {
    const t = db.transaction(["counter", "outbox"], mode, { durability: "strict" });
    const out = {};
    work(t.objectStore("counter"), t.objectStore("outbox"), out);
    t.oncomplete = () => ok(out.value);
    t.onabort = () => fail(t.error);
  });
const all = () => tx("readonly", (_, o, out) => (o.getAll().onsuccess = (e) => (out.value = e.target.result)));
// Chỉ đổi bước khi đơn còn đúng ở bước cũ, trong một transaction
const move = (id, from, change) =>
  tx("readwrite", (_, o, out) => {
    o.get(id).onsuccess = (e) => {
      const order = e.target.result;
      if (order?.step !== from) return;
      out.value = { ...order, ...change };
      if (change) o.put(out.value);
      else o.delete(id);
    };
  });

// "ok", "lost", hoặc mã lỗi rõ ràng (4xx có code)
async function call(method, path, body) {
  try {
    const r = await fetch(path, { method, body: JSON.stringify(body), signal: AbortSignal.timeout(3000) });
    if (r.ok) return "ok";
    return (r.status < 500 && (await r.json()).code) || "lost";
  } catch {
    return "lost";
  }
}
const send = ({ id, callNumber }, soldOffline, ticketPrinted = false) =>
  call("POST", "/api/pos/orders", { id: BREAK === "new-id" && soldOffline ? crypto.randomUUID() : id, callNumber, soldOffline, ticketPrinted });

async function confirm(id) {
  if ((await call("PUT", "/api/pos/confirmation", { id })) !== "lost") await move(id, "confirming", null);
}

async function sell() {
  const order = await tx("readwrite", (c, o, out) => {
    c.get("last").onsuccess = (e) => {
      const n = (e.target.result ?? 0) + 1;
      c.put(n, "last");
      out.value = { id: crypto.randomUUID(), n, callNumber: `A${String(n).padStart(2, "0")}`, soldAt: Date.now(), step: "sending" };
      o.put(out.value);
    };
  });
  await world("sold", order);
  firstSend(order, false);
}

async function firstSend(order, reloaded) {
  const answer = await send(order, reloaded);
  if (answer === "ok") {
    if (await move(order.id, "sending", { step: "confirming" })) await confirm(order.id);
  } else if (answer !== "lost") {
    await world("unexpected", { answer, order });
  } else if (await move(order.id, "sending", { step: "printing" })) await strip(order, reloaded, "sending");
}

const queue = (order, ticketPrinted) => move(order.id, "printing", { step: "queued", ticketPrinted });

// In phiếu dải đen. Sau khi trang bị tải lại thì phải hỏi trước, vì quầy pha có thể đã bấm "Không có phiếu"
async function strip(order, reloaded, from) {
  if (reloaded) {
    const old = BREAK === "old-rule"; // luật viết ở NM-3: chỉ hỏi "đã làm chưa" khi đơn sending quá 10 giây
    const askMade = !old || (from === "sending" && Date.now() - order.soldAt > 10_000);
    const a = await world("ask", { id: order.id, askMade });
    if (a.printed || (askMade && a.made)) return queue(order, true);
  }
  if ((await world("print", order)).ok) return queue(order, true);
  // Máy in hỏng: nhân viên nói chuyện với quầy pha rồi chọn một trong hai nút
  const a = await world("ask", { id: order.id, askMade: true });
  if (a.made) return queue(order, true);
  if (Math.random() < 0.5) {
    await world("tell", { id: order.id });
    return queue(order, true);
  }
  await queue(order, false);
  await world("waitForKds", { id: order.id });
}

let draining = false;
async function drain() {
  if (draining) return;
  draining = true;
  try {
    for (const o of (await all()).sort((a, b) => a.soldAt - b.soldAt)) {
      if (o.step === "confirming") await confirm(o.id);
      if (o.step !== "queued") continue;
      const answer = await send(o, true, o.ticketPrinted);
      if (answer === "lost") break;
      if (answer !== "ok") await world("unexpected", { answer, order: o });
      else if (o.ticketPrinted) await move(o.id, "queued", null);
      else if (await move(o.id, "queued", { step: "confirming" })) await confirm(o.id);
    }
  } finally {
    draining = false;
  }
}

for (const o of await all()) {
  if (o.step === "sending") firstSend(o, true);
  if (o.step === "printing") strip(o, true, "printing");
}
drain();
setInterval(drain, 15_000);
window.pos = {
  sell,
  pending: async () => (await all()).map((o) => o.step),
  sold: () => tx("readonly", (c, _, out) => (c.get("last").onsuccess = (e) => (out.value = e.target.result ?? 0))),
};
