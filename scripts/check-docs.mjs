// Kiểm tra tài liệu, backlog, bằng chứng và bản bàn giao.
// Dùng: node scripts/check-docs.mjs [--handoff]

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const loi = [];
const doc = (f) => {
  if (existsSync(f)) return readFileSync(f, "utf8").normalize("NFC");
  loi.push(`Thiếu file ${f}`);
  return "";
};
const git = (...a) => {
  try {
    return execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
};
const hang = (s) =>
  s
    .split("\n")
    .filter((l) => l.startsWith("|"))
    .map((l) =>
      l
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim()),
    );
const muc = (s, ten) => {
  const p = s.split(/^## /m).find((x) => x.split("\n")[0].trim() === ten);
  return p === undefined ? null : p.split("\n").slice(1).join("\n").trim();
};

// 1. Prompt mở phiên sau
const prompt = doc("docs/ban-giao/PROMPT.md");
const soKyTu = [...prompt].length;
if (soKyTu >= 4000) loi.push(`PROMPT.md dài ${soKyTu} ký tự, phải dưới 4000`);
const MUC_PROMPT = [
  "READ IN ORDER",
  "CHECK BEFORE CHANGING ANYTHING",
  "NEXT TASK",
  "UNFINISHED / RISKS",
  "DO NOT",
  "ASK ME",
];
const dongPrompt = prompt.split("\n");
const laTieuDe = (l) => MUC_PROMPT.some((h) => l.trim() === h);
for (const h of MUC_PROMPT) {
  const i = dongPrompt.findIndex((l) => l.trim() === h);
  if (i < 0) {
    loi.push(`PROMPT.md thiếu mục "${h}"`);
    continue;
  }
  const sau = dongPrompt.slice(i + 1);
  const het = sau.findIndex(laTieuDe);
  if (!(het < 0 ? sau : sau.slice(0, het)).some((l) => l.trim())) loi.push(`PROMPT.md bỏ trống mục "${h}"`);
}
if (/\/(home|Users)\//.test(prompt)) loi.push("PROMPT.md có đường dẫn riêng của máy");

// 2. Bản bàn giao
const handoff = doc("docs/ban-giao/HANDOFF.md");
for (const h of [
  "Mục tiêu hiện tại",
  "Trạng thái tác vụ",
  "Nhánh và commit",
  "Chưa commit, chưa push, chưa merge",
  "Quyết định mới",
  "Kết quả kiểm tra",
  "Rủi ro và điều chưa kiểm chứng",
  "Bước tiếp theo",
])
  if (!muc(handoff, h)) loi.push(`HANDOFF.md thiếu hoặc bỏ trống mục "${h}"`);
const commitViec = handoff.match(/Commit công việc: `([0-9a-f]{7,40})`/)?.[1];
if (!commitViec) loi.push('HANDOFF.md thiếu dòng "Commit công việc: `<mã>`"');
else if (git("merge-base", "--is-ancestor", commitViec, "HEAD") === null)
  loi.push(`HANDOFF.md ghi commit ${commitViec}, không có trong lịch sử của HEAD`);

// Việc dở nằm trên nhánh tác vụ, không nằm trên develop
const viecDo = handoff.match(/^- Việc dở: (?:không có|`([^`\s]+)` tại `([0-9a-f]{7,40})`)\s*$/m);
if (!viecDo) loi.push('HANDOFF.md thiếu dòng "- Việc dở: không có" hoặc "- Việc dở: `<nhánh>` tại `<mã>`"');

// 3. Truy vết yêu cầu
const dacTa = doc("docs/dac-ta.md");
const yeuCau = new Map(
  hang(dacTa)
    .filter((r) => /^[A-Z]{2}-\d+$/.test(r[0]))
    .map((r) => [r[0], r[3]]),
);
const quyetDinh = new Set(
  hang(doc("docs/quyet-dinh.md"))
    .map((r) => r[0])
    .filter((m) => /^QD-\d+$/.test(m)),
);
const nguon = [...yeuCau.values()].flatMap((s) => s.split(",").map((x) => x.trim()));
for (let i = 1; i <= 10; i++) if (!nguon.includes(String(i))) loi.push(`Brief §4 mục ${i} chưa có yêu cầu nào`);

// 4. Backlog và bằng chứng
const backlog = hang(doc("docs/backlog.md")).filter((r) => /^(NM|T)-\d+$/.test(r[0]));
if (!backlog.length) loi.push("backlog.md không có tác vụ nào");
const daDung = new Set();
for (const r of backlog) {
  const [ma] = r;
  const trangThai = r.at(-1);
  if (!["chờ", "đang làm", "xong", "chặn"].includes(trangThai)) loi.push(`${ma}: trạng thái lạ "${trangThai}"`);
  if (ma.startsWith("T-")) {
    const cac = r[2].match(/[A-Z]{2}-\d+/g) ?? [];
    if (!cac.length) loi.push(`${ma}: không có mã yêu cầu`);
    for (const m of cac) {
      daDung.add(m);
      if (!yeuCau.has(m) && !quyetDinh.has(m)) loi.push(`${ma}: mã ${m} không tồn tại`);
    }
  }
  if (trangThai !== "xong") continue;
  const f = `docs/bang-chung/${ma}.md`;
  if (!existsSync(f)) {
    loi.push(`${ma}: ghi xong nhưng thiếu ${f}`);
    continue;
  }
  if (!git("ls-files", f)) loi.push(`${f}: chưa được git add`);
  const b = doc(f);
  const c = b.match(/^- Commit: `?([0-9a-f]{7,40})/m)?.[1];
  if (!c) loi.push(`${f}: thiếu mã commit`);
  else if (git("merge-base", "--is-ancestor", c, "HEAD") === null) loi.push(`${f}: commit ${c} không có trong lịch sử`);
  if (!/^- Thời điểm: \d{4}-\d{2}-\d{2} \d{2}:\d{2}/m.test(b)) loi.push(`${f}: thiếu thời điểm`);
  if (!/^- Đánh giá: ĐẠT/m.test(b)) loi.push(`${f}: chưa có kết luận ĐẠT`);
  if (!/^- Context sau merge: \S/m.test(b)) loi.push(`${f}: thiếu mức context`);
  for (const h of ["Lệnh và kết quả", "Kết luận của agent đánh giá", "Chưa kiểm chứng"])
    if (!muc(b, h)) loi.push(`${f}: thiếu hoặc bỏ trống mục "${h}"`);
}
for (const m of yeuCau.keys()) if (!daDung.has(m)) loi.push(`Yêu cầu ${m} chưa có tác vụ nào làm`);

// 5. Chỉ khi bàn giao: mọi thứ phải lấy được từ máy khác
if (process.argv.includes("--handoff")) {
  if (git("fetch", "origin", "--prune", "--quiet") === null)
    loi.push("Không fetch được origin, chưa kiểm tra được bàn giao");
  for (const l of (git("worktree", "list", "--porcelain") ?? "").split("\n")) {
    if (!l.startsWith("worktree ")) continue;
    const w = l.slice(9);
    if (!existsSync(w)) loi.push(`Worktree ${w} đã bị xóa tay. Chạy: git worktree prune`);
    else if (git("-C", w, "status", "--porcelain") !== "") loi.push(`Còn file chưa commit trong ${w}`);
  }
  if (git("diff", "--quiet", "refs/remotes/origin/develop", "--", "docs/ban-giao") === null)
    loi.push("Bản bàn giao chưa có trên origin/develop");
  for (const n of (
    git(
      "for-each-ref",
      "--format=%(refname:lstrip=3)",
      "--no-merged=refs/remotes/origin/develop",
      "refs/remotes/origin/task",
      "refs/remotes/origin/hotfix",
    ) ?? ""
  )
    .split("\n")
    .filter(Boolean))
    if (!handoff.includes(`\`${n}\``)) loi.push(`Nhánh ${n} chưa merge mà HANDOFF không nhắc tới`);
  if (git("stash", "list")) loi.push("Còn thay đổi trong stash");
  if (git("rev-list", "--count", "HEAD", "--not", "--remotes=origin") !== "0") loi.push("HEAD có commit chưa push");
  const nhanh = (git("for-each-ref", "--format=%(refname:short)", "refs/heads") ?? "").split("\n").filter(Boolean);
  for (const n of nhanh)
    if (git("rev-list", "--count", n, "--not", "--remotes=origin") !== "0") loi.push(`Nhánh ${n} có commit chưa push`);
  if (viecDo?.[1] && git("merge-base", "--is-ancestor", viecDo[2], `refs/remotes/origin/${viecDo[1]}`) === null)
    loi.push(`Việc dở: origin/${viecDo[1]} không có commit ${viecDo[2]}`);
  if (commitViec) {
    const khac = (git("diff", "--name-only", commitViec, "HEAD") ?? "")
      .split("\n")
      .filter((f) => f && !f.startsWith("docs/"));
    if (khac.length) loi.push(`HANDOFF cũ: sau commit công việc còn đổi ${khac.join(", ")}`);
  }
  for (const r of backlog)
    if (r.at(-1) === "xong" && /Context sau merge: chờ ghi/.test(doc(`docs/bang-chung/${r[0]}.md`)))
      loi.push(`${r[0]}: chưa ghi context sau merge`);
}

if (loi.length) {
  console.error(`HỎNG (${loi.length}):\n- ${loi.join("\n- ")}`);
  process.exit(1);
}
console.log(`ĐẠT: ${yeuCau.size} yêu cầu, ${backlog.length} tác vụ, PROMPT.md ${soKyTu} ký tự`);
