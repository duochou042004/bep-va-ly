// KDS thử nghiệm kèm "người pha" luôn phản ứng ngay, là trường hợp xấu nhất cho mốc 10 giây (QD-30).
const world = (what, body) =>
  fetch(`/world/${what}`, { method: "POST", body: JSON.stringify(body ?? {}) }).then((r) => r.json());
const api = (method, path, body) =>
  fetch(`/api/kds/${path}`, { method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(3000) });

let cards = [];
let loadedAt = 0;
const pressed = new Set(JSON.parse(localStorage.pressed ?? "[]"));
const save = () => (localStorage.pressed = JSON.stringify([...pressed]));

async function poll() {
  try {
    for (const id of [...pressed]) {
      if ((await api("PUT", "confirmation", { id })).ok) {
        cards.filter((c) => c.id === id).forEach((c) => (c.confirmed = true));
        pressed.delete(id);
        save();
      }
    }
    const r = await api("GET", "active");
    if (r.ok) {
      cards = await r.json();
      loadedAt = performance.now();
      const { made } = await world("state");
      for (const c of cards) if (c.confirmed && made[c.id]) await api("PUT", "ready", { id: c.id });
    }
  } catch {}
  setTimeout(poll, 1000);
}

async function barista() {
  const { strips, made, told } = await world("state");
  for (const id of strips) if (!made[id]?.includes("ticket")) await world("make", { id, path: "ticket" });
  for (const c of cards) {
    if ((c.confirmed || pressed.has(c.id)) && !made[c.id]?.includes("kds")) await world("make", { id: c.id, path: "kds" });
    else if (!c.confirmed && !pressed.has(c.id) && c.ageMs + performance.now() - loadedAt > 10_000 && !strips.includes(c.id) && !told.includes(c.id)) {
      pressed.add(c.id);
      save();
      await world("pressed", { id: c.id });
    }
  }
  setTimeout(barista, 100);
}
poll();
barista();
