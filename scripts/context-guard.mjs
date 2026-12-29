// Nhắc Claude khi context tới ngưỡng trong docs/quy-trinh.md. Hook trong .claude/settings.json gọi file này.
// Dữ liệu hook không có số token, nên đọc từ phản hồi API gần nhất trong file ghi phiên.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const START = 250_000;
const SOFT = 300_000;
const HARD = 400_000;
const STEP = 50_000; // giữa một lượt, chỉ nhắc lại sau mỗi 50K

const input = JSON.parse(readFileSync(0, "utf8"));
const event = input.hook_event_name;
if (input.agent_id) process.exit(0);

// Trả số token, null khi vừa nén xong nên chưa có số mới, undefined khi chưa có phản hồi nào,
// NaN khi phản hồi mới nhất không đọc được số. Không lùi về số cũ, vì số cũ thấp hơn thực tế.
const readTokens = (lines) => {
  for (const line of lines.toReversed()) {
    if (!line.includes('"assistant"') && !line.includes('"compact_boundary"')) continue;
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue; // dòng đang ghi dở
    }
    if (entry.isSidechain) continue;
    if (entry.type === "system" && entry.subtype === "compact_boundary") return null;
    if (entry.type !== "assistant") continue;
    const usage = entry.message?.usage ?? {};
    const total =
      usage.input_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens + usage.output_tokens;
    if (total !== 0) return total; // 0 là tin báo lỗi do Claude Code tự ghi
  }
};

const hasTranscript = existsSync(input.transcript_path);
const lines = hasTranscript ? readFileSync(input.transcript_path, "utf8").trimEnd().split("\n") : [];
const tokens = readTokens(lines);

const stateFile = join(tmpdir(), `bep-va-ly-context-${input.session_id}.json`);
let state = { reminded: 0, blocked: 0 };
try {
  state = JSON.parse(readFileSync(stateFile, "utf8"));
} catch {
  // chưa có, hoặc hook chạy song song đang ghi dở
}
const save = (change) => writeFileSync(stateFile, JSON.stringify({ ...state, ...change }));
const say = (text) =>
  console.log(
    JSON.stringify({ systemMessage: text, hookSpecificOutput: { hookEventName: event, additionalContext: text } }),
  );

if (!(tokens >= START)) {
  // Không đo được thì phải nói, kẻo tưởng là đang thấp. Phiên mới có thể ghi hơn 50 dòng trước phản hồi đầu tiên
  const missing = !hasTranscript && event === "PostToolUse"; // phiên mới mở thì file chưa có là bình thường
  if (Number.isNaN(tokens) || missing || (tokens === undefined && lines.length > 200)) {
    if (!state.unknown && event !== "Stop") {
      save({ unknown: true });
      say("Không đo được context từ file ghi phiên. Tự đo bằng get_usage hoặc /context (docs/quy-trinh.md).");
    }
  } else if (state.reminded || state.blocked) save({ reminded: 0, blocked: 0 });
  process.exit(0);
}

const step = Math.floor(tokens / STEP);
const action =
  tokens >= HARD
    ? "Giới hạn cứng: bàn giao phải đã xong. Chưa xong thì chỉ làm skill ban-giao, không làm gì khác."
    : tokens >= SOFT
      ? "Giới hạn mềm: không nhận tác vụ mới. Hoàn thành hoặc tạm dừng an toàn bước đang làm, rồi dùng skill ban-giao."
      : "Làm xong vòng tác vụ hiện tại rồi dùng skill ban-giao.";
const text = `Context ${Math.round(tokens / 1000)}K. ${action}`;

if (event === "Stop") {
  // Mỗi mốc chỉ chặn một lần, nên không lặp vô hạn và vẫn dừng được để hỏi chủ dự án
  if (tokens < SOFT || step <= state.blocked) process.exit(0);
  const check = spawnSync(process.execPath, [fileURLToPath(new URL("check-docs.mjs", import.meta.url)), "--handoff"], {
    encoding: "utf8",
    timeout: 60_000,
  });
  if (check.status === 0) process.exit(0);
  save({ blocked: step });
  console.log(
    JSON.stringify({ decision: "block", reason: `${text}\nBàn giao chưa đạt:\n${check.stderr.slice(0, 3000)}` }),
  );
} else if (event === "UserPromptSubmit" || step > state.reminded) {
  save({ reminded: step });
  say(text);
}
