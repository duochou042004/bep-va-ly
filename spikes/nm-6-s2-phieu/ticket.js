// Vẽ phiếu 80mm thành ảnh 1 bit ngay trong trang, rồi đóng gói ESC/POS. Dùng một lần, không chép sang sản phẩm.
export const WIDTH = 576; // máy in 80mm, 203 dpi, vùng in 72mm
const PAD = 8;
const FONT = "BeVietnamPro";

export async function loadFonts() {
  const vietnamese = "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB";
  for (const weight of ["400", "700"])
    for (const [part, range] of [["latin", "U+0000-00FF,U+2013-2026"], ["vietnamese", vietnamese]]) {
      const f = new FontFace(FONT, `url(font/be-vietnam-pro-${part}-${weight}-normal.woff2)`, { weight, unicodeRange: range });
      document.fonts.add(await f.load());
    }
}

export const measure = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
export const font = (size, weight = 400) => `${weight} ${size}px ${FONT}`;

// Chữ hoa có dấu chồng cao hơn hẳn chữ thường, nên chiều cao dòng phải đo, không đặt theo tỉ lệ cỡ chữ
const lineBox = () => {
  const m = measure.measureText("ẪỖỂỴỰgjp|,");
  const up = Math.ceil(m.actualBoundingBoxAscent) + 1;
  return { up, height: up + Math.ceil(m.actualBoundingBoxDescent) + 1 };
};
const inkWidth = (text) => {
  const m = measure.measureText(text);
  return Math.max(m.width, m.actualBoundingBoxRight);
};

// Xuống dòng theo từ, từ quá dài thì cắt theo chữ. Không bao giờ bỏ chữ nào
export function wrap(text, width) {
  const lines = [""];
  for (const word of text.normalize("NFC").split(/\s+/)) {
    const joined = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (inkWidth(joined) <= width) lines[lines.length - 1] = joined;
    else {
      if (lines.at(-1)) lines.push("");
      for (const { segment } of new Intl.Segmenter("vi").segment(word)) {
        if (inkWidth(lines.at(-1) + segment) > width) lines.push("");
        lines[lines.length - 1] += segment;
      }
    }
  }
  return lines;
}

// rows: { text, right, size, weight, align, indent, black } hoặc { rule: true }
export function layout(rows) {
  const out = [];
  let y = PAD;
  for (const r of rows) {
    if (r.rule) {
      out.push({ rule: true, y: y + 8 });
      y += 18;
      continue;
    }
    const size = r.size ?? 26;
    measure.font = font(size, r.weight);
    const rightWidth = r.right ? measure.measureText(r.right).width + 16 : 0;
    const left = PAD + (r.indent ?? 0);
    const lines = wrap(r.text, WIDTH - left - PAD - rightWidth);
    const { up, height } = lineBox();
    out.push({ ...r, size, lines, left, y, up, height });
    y += height * lines.length;
  }
  return { out, height: y + PAD };
}

export function render(rows) {
  const { out, height } = layout(rows);
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height });
  const c = canvas.getContext("2d", { willReadFrequently: true });
  c.fillStyle = "#fff";
  c.fillRect(0, 0, WIDTH, height);
  for (const r of out) {
    c.fillStyle = "#000";
    if (r.rule) {
      c.fillRect(PAD, r.y, WIDTH - 2 * PAD, 2);
      continue;
    }
    if (r.black) {
      c.fillRect(0, r.y, WIDTH, r.height * r.lines.length);
      c.fillStyle = "#fff";
    }
    c.font = font(r.size, r.weight);
    r.lines.forEach((line, i) => {
      const base = r.y + i * r.height + r.up;
      c.textAlign = r.align ?? "left";
      c.fillText(line, r.align === "center" ? WIDTH / 2 : r.left, base);
      if (r.right && i === 0) {
        c.textAlign = "right";
        c.fillText(r.right, WIDTH - PAD, base);
      }
    });
  }
  const img = c.getImageData(0, 0, WIDTH, height);
  for (let i = 0; i < img.data.length; i += 4) img.data.fill(img.data[i] < 128 ? 0 : 255, i, i + 3);
  c.putImageData(img, 0, 0);
  return canvas;
}

// GS v 0, chia dải 128 dòng để không tràn bộ đệm máy in, rồi đẩy giấy và cắt
export function escPos(canvas) {
  const { data } = canvas.getContext("2d").getImageData(0, 0, WIDTH, canvas.height);
  const bytes = [0x1b, 0x40];
  for (let top = 0; top < canvas.height; top += 128) {
    const h = Math.min(128, canvas.height - top);
    bytes.push(0x1d, 0x76, 0x30, 0, WIDTH / 8, 0, h, 0);
    for (let y = top; y < top + h; y++)
      for (let x = 0; x < WIDTH; x += 8) {
        let b = 0;
        for (let k = 0; k < 8; k++) if (data[(y * WIDTH + x + k) * 4] === 0) b |= 0x80 >> k;
        bytes.push(b);
      }
  }
  return new Uint8Array([...bytes, 0x1d, 0x56, 66, 0]);
}
