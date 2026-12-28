// S2: phiếu 80mm tiếng Việt có đủ dấu không. Ghi ảnh vào docs/bang-chung/NM-6/.
// Dùng: node spikes/nm-6-s2-phieu/check.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { chromium } from "@playwright/test";

const server = createServer((req, res) => {
  if (req.url === "/") return res.writeHead(200, { "content-type": "text/html" }).end("<!doctype html><meta charset=utf-8>");
  res.writeHead(200, { "content-type": req.url.endsWith(".js") ? "text/javascript" : "font/woff2" });
  res.end(readFileSync(new URL(`.${req.url}`, import.meta.url)));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch();
let failed = false;
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const result = await page.evaluate(async () => {
    const t = await import("/ticket.js");
    await t.loadFonts();
    const checks = [];
    const check = (name, ok, detail) => checks.push({ name, ok, detail });
    const base = "aăâeêioôơuưy";
    const lower = [...base].flatMap((c) => ["", "\u0300", "\u0301", "\u0309", "\u0303", "\u0323"].map((m) => (c + m).normalize("NFC")));
    const letters = [...lower, "đ", ...lower.map((c) => c.toUpperCase()), "Đ"];
    check("đủ 146 chữ có dấu và nguyên âm gốc", letters.length === 146 && letters.every((c) => c.length === 1), letters.length);

    const ctx = t.measure;
    const draw = (text, fontText, size) => {
      const n = Math.ceil(size * 1.5);
      ctx.canvas.width = n;
      ctx.canvas.height = Math.ceil(size * 1.8);
      ctx.font = fontText;
      ctx.fillText(text, 4, Math.round(size * 1.3));
      const { data } = ctx.getImageData(0, 0, n, ctx.canvas.height);
      return Array.from({ length: data.length / 4 }, (_, i) => +(data[i * 4 + 3] > 127));
    };
    const missing = letters.filter((c) => [400, 700].some((w) =>
      draw(c, `${t.font(48, w)}, serif`, 48).join("") !== draw(c, `${t.font(48, w)}, monospace`, 48).join("")));
    check("chữ nào cũng có trong Be Vietnam Pro, không mượn font khác", !missing.length, missing.join(" "));
    const alien = "Ж";
    check("phép thử trên bắt được chữ không có trong font",
      draw(alien, `${t.font(48)}, serif`, 48).join("") !== draw(alien, `${t.font(48)}, monospace`, 48).join(""));

    // Hai chữ giống nhau nhất sau khi thành đen trắng khác nhau bao nhiêu chấm, theo cỡ chữ
    const closest = {};
    for (const size of [20, 22, 24, 26, 28, 32])
      for (const weight of [400, 700]) {
        const shapes = letters.map((c) => draw(c, t.font(size, weight), size));
        let best = [Infinity, ""];
        for (let i = 0; i < shapes.length; i++)
          for (let j = i + 1; j < shapes.length; j++) {
            const d = shapes[i].reduce((s, v, k) => s + (v ^ shapes[j][k]), 0);
            if (d < best[0]) best = [d, letters[i] + letters[j]];
          }
        closest[`${size}/${weight}`] = `${best[0]} (${best[1]})`;
      }
    check("từ cỡ 26, hai chữ bất kỳ khác nhau ít nhất 6 chấm",
      Object.entries(closest).every(([k, v]) => Number.parseInt(k) < 26 || Number.parseInt(v) >= 6), JSON.stringify(closest));

    const LONG = "Trà sữa ô long nướng kem trứng muối, trân châu đường đen nhỏ";
    const NOTE = "Khách dị ứng đậu phộng, nhờ rửa kỹ bình lắc. Ít ngọt, để riêng trân châu, đổi ống hút giấy, ghi tên Nguyễn Thị Ánh Tuyết lên ly, khách đợi ở bàn cạnh cửa sổ, gọi nhỏ giúp vì có em bé đang ngủ, cảm ơn";
    check("dữ liệu mẫu: tên món 60 ký tự, ghi chú gần 200 ký tự", LONG.length === 60 && NOTE.length > 190 && NOTE.length <= 200, `${LONG.length}, ${NOTE.length}`);
    const ticket = [
      { text: "MẤT MẠNG, PHA THEO PHIẾU NÀY", size: 30, weight: 700, align: "center", black: true },
      { text: "A107", size: 110, weight: 700, align: "center" },
      { text: "PHIẾU PHA CHẾ  09:12  05/01/2027", size: 26, align: "center" },
      { rule: true },
      { text: `2 × ${LONG}`, size: 34, weight: 700 },
      { text: "Ít đường, Không đá, Trân châu, Thạch cà phê, Kem muối", size: 28, indent: 40 },
      { text: `Ghi chú: ${NOTE}`, size: 28, indent: 40 },
      { rule: true },
      { text: "1 × Bạc xỉu (M)", size: 34, weight: 700 },
      { text: "Sữa yến mạch, Ít đá", size: 28, indent: 40 },
      { rule: true },
      { text: "1 × Croissant bơ", size: 34, weight: 700 },
      { text: "Làm nóng: Có", size: 28, indent: 40 },
    ];
    const receipt = [
      { text: "BẾP & LY", size: 44, weight: 700, align: "center" },
      { text: "Số 1 Đường Mẫu, Phường Ví Dụ", size: 26, align: "center" },
      { text: "HÓA ĐƠN TẠM", size: 32, weight: 700, align: "center" },
      { text: "Không phải hóa đơn thuế", size: 26, align: "center" },
      { rule: true },
      { text: "Số gọi A107", right: "09:12 05/01/2027", size: 26 },
      { text: "Người bán: Nguyễn Thị Ánh Tuyết", size: 26 },
      { rule: true },
      { text: `2 × ${LONG}`, right: "150.000", weight: 700 },
      { text: "Trân châu +5.000, Thạch cà phê +5.000, Kem muối +10.000", size: 26, indent: 32 },
      { text: "1 × Bạc xỉu (M)", right: "40.000", weight: 700 },
      { text: "Sữa yến mạch +8.000", size: 26, indent: 32 },
      { text: "1 × Croissant bơ", right: "32.000", weight: 700 },
      { rule: true },
      { text: "Tổng cộng", right: "222.000 đ", size: 36, weight: 700 },
      { text: "Tiền mặt", right: "500.000 đ" },
      { text: "Tiền thối", right: "278.000 đ" },
      { rule: true },
      { text: "Cảm ơn quý khách, hẹn gặp lại!", size: 26, align: "center" },
    ];
    const alphabet = [{ text: "Bảng chữ thử", size: 28, weight: 700, align: "center" }, ...[26, 28].flatMap((size) => [400, 700].map((weight) => ({ text: letters.join(" "), size, weight })))];

    const images = {};
    for (const [name, rows] of Object.entries({ "phieu-pha-che": ticket, "hoa-don-tam": receipt, "bang-chu": alphabet })) {
      const start = performance.now();
      const canvas = t.render(rows);
      const bytes = t.escPos(canvas);
      const ms = Math.round(performance.now() - start);
      const { out } = t.layout(rows);
      const lost = out.filter((r) => r.lines && r.lines.join("").replace(/\s/g, "") !== r.text.replace(/\s/g, ""));
      check(`${name}: xuống dòng không mất chữ nào`, !lost.length, lost.map((r) => r.text).join());
      const over = [];
      const clipped = [];
      for (const r of out.filter((x) => x.lines)) {
        ctx.font = t.font(r.size, r.weight);
        r.lines.forEach((line, i) => {
          const m = ctx.measureText(line);
          const limit = t.WIDTH - 8 - (r.right && i === 0 ? ctx.measureText(r.right).width + 8 : 0);
          const end = r.align === "center" ? (t.WIDTH + m.width) / 2 : r.left + m.actualBoundingBoxRight;
          if (end > limit) over.push(line);
          if (m.actualBoundingBoxAscent > r.up || m.actualBoundingBoxDescent > r.height - r.up) clipped.push(line);
        });
      }
      check(`${name}: không tràn mép, không đè lên giá`, !over.length, over.join(" | "));
      check(`${name}: dấu không chạm dòng trên hay dòng dưới`, !clipped.length, clipped.join(" | "));

      // Đọc ngược ESC/POS thành ảnh, phải trùng từng chấm
      const px = canvas.getContext("2d").getImageData(0, 0, t.WIDTH, canvas.height).data;
      let at = 2;
      let y = 0;
      let wrong = 0;
      while (bytes[at] === 0x1d && bytes[at + 1] === 0x76) {
        const w = bytes[at + 4] + bytes[at + 5] * 256;
        const h = bytes[at + 6] + bytes[at + 7] * 256;
        at += 8;
        for (let r = 0; r < h; r++, y++)
          for (let x = 0; x < w * 8; x++) if (!!(bytes[at + r * w + (x >> 3)] & (0x80 >> (x & 7))) !== (px[(y * t.WIDTH + x) * 4] === 0)) wrong++;
        at += w * h;
      }
      check(`${name}: đọc ngược ESC/POS trùng ảnh từng chấm`, wrong === 0 && y === canvas.height, `${t.WIDTH}×${canvas.height} chấm, ${bytes.length} byte, ${ms} ms`);
      images[name] = canvas.toDataURL("image/png").split(",")[1];
    }
    const nfd = ticket.map((r) => (r.text ? { ...r, text: r.text.normalize("NFD") } : r));
    check("chữ tổ hợp (NFD) ra cùng ảnh với chữ dựng sẵn (NFC)", t.render(nfd).toDataURL() === t.render(ticket).toDataURL());
    return { checks, images };
  });
  for (const { name, ok, detail } of result.checks) {
    console.log(`${ok ? "đạt" : "HỎNG"}: ${name}${detail === undefined || detail === "" ? "" : ` (${detail})`}`);
    failed ||= !ok;
  }
  for (const [name, png] of Object.entries(result.images))
    writeFileSync(new URL(`../../docs/bang-chung/NM-6/${name}.png`, import.meta.url), Buffer.from(png, "base64"));
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? "HỎNG: S2" : "ĐẠT: S2");
process.exit(failed ? 1 : 0);
