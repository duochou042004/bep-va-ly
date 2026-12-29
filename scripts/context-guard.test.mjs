import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";

let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "context-guard-"));
  copyFileSync(fileURLToPath(new URL("context-guard.mjs", import.meta.url)), join(dir, "context-guard.mjs"));
  handoff(false);
});
afterEach(() => rmSync(dir, { recursive: true }));

const handoff = (ok) =>
  writeFileSync(join(dir, "check-docs.mjs"), ok ? "" : 'console.error("HANDOFF cũ"); process.exit(1);');
const usage = (tokens) => ({
  input_tokens: 2,
  cache_creation_input_tokens: 1000,
  cache_read_input_tokens: tokens - 1502,
  output_tokens: 500,
});
const reply = (tokens, more) => JSON.stringify({ type: "assistant", message: { usage: usage(tokens) }, ...more });
const run = (event, lines, more) => {
  const transcript = join(dir, "transcript.jsonl");
  writeFileSync(transcript, `${lines.join("\n")}\n`);
  const result = spawnSync(process.execPath, [join(dir, "context-guard.mjs")], {
    input: JSON.stringify({ hook_event_name: event, session_id: "s", transcript_path: transcript, ...more }),
    env: { ...process.env, TMPDIR: dir },
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout) : null;
};
const context = (output) => output?.hookSpecificOutput.additionalContext;

test("nhắc đúng mức ở từng ngưỡng", () => {
  assert.equal(run("UserPromptSubmit", [reply(249_999)]), null);
  assert.match(context(run("UserPromptSubmit", [reply(250_000)])), /^Context 250K\. Làm xong vòng tác vụ hiện tại/);
  assert.match(context(run("UserPromptSubmit", [reply(299_999)])), /Làm xong vòng tác vụ hiện tại/);
  assert.match(context(run("UserPromptSubmit", [reply(300_000)])), /Giới hạn mềm/);
  assert.match(context(run("UserPromptSubmit", [reply(399_999)])), /Giới hạn mềm/);
  assert.match(context(run("UserPromptSubmit", [reply(400_000)])), /Giới hạn cứng/);
});

test("giữa một lượt chỉ nhắc lại sau mỗi 50K, nén xong thì nhắc lại từ đầu", () => {
  assert.ok(run("PostToolUse", [reply(260_000)]));
  assert.equal(run("PostToolUse", [reply(270_000)]), null);
  assert.ok(run("PostToolUse", [reply(300_000)]));
  assert.equal(run("PostToolUse", [reply(20_000)]), null);
  assert.ok(run("PostToolUse", [reply(260_000)]));
});

test("chặn kết thúc từ 300K khi bàn giao chưa đạt, mỗi mốc một lần", () => {
  assert.equal(run("Stop", [reply(299_999)]), null);
  const output = run("Stop", [reply(310_000)]);
  assert.equal(output.decision, "block");
  assert.match(output.reason, /HANDOFF cũ/);
  assert.equal(run("Stop", [reply(320_000)]), null);
  assert.equal(run("Stop", [reply(350_000)]).decision, "block");
  handoff(true);
  assert.equal(run("Stop", [reply(400_000)]), null);
  handoff(false);
  assert.equal(run("Stop", [reply(410_000)]).decision, "block", "đạt rồi hỏng trong cùng một mốc");
});

test("bỏ qua số của agent phụ, số cũ trước khi nén, và dòng đang ghi dở", () => {
  const compacted = JSON.stringify({ type: "system", subtype: "compact_boundary" });
  assert.equal(run("UserPromptSubmit", [reply(10_000), reply(500_000, { isSidechain: true })]), null);
  assert.equal(run("UserPromptSubmit", [reply(500_000)], { agent_id: "a" }), null);
  assert.equal(run("UserPromptSubmit", [reply(500_000), compacted]), null);
  assert.match(context(run("UserPromptSubmit", [reply(310_000), '{"type":"assistant","usage"'])), /310K/);
});

test("không đo được thì báo một lần, phiên mới mở thì im lặng", () => {
  const lines = Array(201).fill(JSON.stringify({ type: "attachment" }));
  assert.equal(run("PostToolUse", lines.slice(0, 60)), null);
  assert.equal(run("Stop", lines), null);
  assert.match(context(run("UserPromptSubmit", lines)), /Không đo được/);
  assert.equal(run("UserPromptSubmit", lines), null);
});

test("định dạng đổi giữa phiên thì báo, không lùi về số cũ", () => {
  const noUsage = JSON.stringify({ type: "assistant", message: {} });
  assert.match(context(run("PostToolUse", [reply(100_000), noUsage])), /Không đo được/);
  const renamed = JSON.stringify({ type: "assistant", message: { usage: { tokens: 1 } } });
  assert.match(context(run("PostToolUse", [reply(100_000), renamed], { session_id: "s2" })), /Không đo được/);
  const failed = JSON.stringify({ type: "assistant", message: { usage: { ...usage(1502), input_tokens: 0 } } });
  const zero = failed.replace(/:(1000|500)\b/g, ":0");
  assert.match(context(run("PostToolUse", [reply(260_000), zero], { session_id: "s3" })), /260K/);
});

test("thiếu file ghi phiên thì báo, file trạng thái hỏng thì coi như chưa có", () => {
  const gone = { transcript_path: join(dir, "gone.jsonl") };
  assert.equal(run("UserPromptSubmit", [], gone), null);
  assert.match(context(run("PostToolUse", [], gone)), /Không đo được/);
  writeFileSync(join(dir, "bep-va-ly-context-s.json"), "");
  assert.ok(run("PostToolUse", [reply(260_000)]));
});
