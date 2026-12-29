// NM-8: cài lỗi vào một bản clone tạm, check-docs.mjs phải bắt được
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, afterEach, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const HANDOFF = "docs/ban-giao/HANDOFF.md";
const PROMPT = "docs/ban-giao/PROMPT.md";
let dir;
const git = (...args) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", stdio: "pipe" }).trim();
const edit = (file, change) => {
  const before = readFileSync(join(dir, file), "utf8");
  const changed = change(before);
  assert.notEqual(changed, before, `không cài được lỗi vào ${file}`);
  writeFileSync(join(dir, file), changed);
};
const check = (...args) => {
  const { status, stderr } = spawnSync(process.execPath, [join(dir, "scripts/check-docs.mjs"), ...args], {
    encoding: "utf8",
  });
  return { status, stderr };
};
const caught = (result, message) => {
  assert.equal(result.status, 1);
  assert.match(result.stderr, message);
};
const workCommit = (hash) => (text) => text.replace(/(Commit công việc: `)[0-9a-f]+/, `$1${hash}`);

before(() => {
  dir = mkdtempSync(join(tmpdir(), "check-docs-"));
  execFileSync("git", ["clone", "--quiet", fileURLToPath(new URL("..", import.meta.url)), dir]);
  copyFileSync(fileURLToPath(new URL("check-docs.mjs", import.meta.url)), join(dir, "scripts/check-docs.mjs"));
});
afterEach(() => git("checkout", "--quiet", "HEAD", "--", "docs"));
after(() => rmSync(dir, { recursive: true, force: true }));

test("bản clone chưa cài lỗi thì đạt", () => assert.deepEqual(check(), { status: 0, stderr: "" }));

test("bàn giao ghi commit không tồn tại", () => {
  edit(HANDOFF, workCommit("0123456789abcdef"));
  caught(check(), /HANDOFF\.md ghi commit 0123456789abcdef, không có trong lịch sử/);
});

test("bàn giao ghi commit có thật nhưng nằm ngoài lịch sử", () => {
  const identity = ["-c", "user.name=test", "-c", "user.email=test@example.invalid"];
  const stray = git(...identity, "commit-tree", "HEAD^{tree}", "-m", "lạc");
  edit(HANDOFF, workCommit(stray));
  caught(check(), new RegExp(`HANDOFF\\.md ghi commit ${stray}, không có trong lịch sử`));
});

test("bàn giao ghi commit cũ, sau đó code còn đổi", () => {
  const root = git("rev-list", "--max-parents=0", "HEAD").split("\n")[0];
  edit(HANDOFF, workCommit(root));
  caught(check("--handoff"), /HANDOFF cũ: sau commit công việc còn đổi/);
});

test("tác vụ ghi xong mà không có file bằng chứng", () => {
  rmSync(join(dir, "docs/bang-chung/NM-7.md"));
  caught(check(), /NM-7: ghi xong nhưng thiếu docs\/bang-chung\/NM-7\.md/);
});

test("tác vụ ghi xong mà bằng chứng chưa có kết luận ĐẠT", () => {
  edit("docs/bang-chung/NM-7.md", (text) => text.replace("- Đánh giá: ĐẠT", "- Đánh giá: KHÔNG ĐẠT"));
  caught(check(), /NM-7\.md: chưa có kết luận ĐẠT/);
});

test("prompt 3.999 ký tự thì đạt, 4.000 thì hỏng", () => {
  const pad = (size) => (text) => text + "ă".repeat(size - [...text.normalize("NFC")].length);
  edit(PROMPT, pad(3999));
  assert.equal(check().status, 0);
  edit(PROMPT, pad(4000));
  caught(check(), /PROMPT\.md dài 4000 ký tự, phải dưới 4000/);
});
