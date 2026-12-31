import { useState } from "react";
import { pairDevice } from "../api";
import { failureOf, NO_ANSWER_MS } from "../failure";
import "./Pair.css";

const MESSAGES: Record<string, string> = {
  PAIRING_CODE_INVALID: "Mã sai, đã dùng hoặc quá 10 phút. Xem lại, hoặc xin mã mới.",
  RATE_LIMITED: "Thử quá nhiều lần. Chờ một phút rồi nhập lại.",
};
const LENGTH = 8;

// Máy lạ hoặc máy ở sai màn hình: nhập mã ghép, rồi về đúng màn hình của máy (TK-1)
export function Pair({ title, children }: { title: string; children: React.ReactNode }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy || code.length < LENGTH) return;
    setBusy(true);
    setError(null);
    const {
      data,
      error: problem,
      response,
    } = await pairDevice({ body: { code }, signal: AbortSignal.timeout(NO_ANSWER_MS) });
    if (data?.kind) {
      location.assign(`/${data.kind}`);
      return;
    }
    const failure = failureOf(problem, response);
    setError(
      failure
        ? (MESSAGES[failure.code] ?? `Máy chủ từ chối (${failure.code}).`)
        : "Không liên lạc được với máy chủ. Thử lại.",
    );
    setBusy(false);
  }

  return (
    <main className="notice pair">
      <h1>{title}</h1>
      <p>{children}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label>
          Mã ghép
          <input
            value={code}
            onChange={(event) =>
              setCode(
                event.target.value
                  .replace(/[^a-z0-9]/gi, "")
                  .toUpperCase()
                  .slice(0, LENGTH),
              )
            }
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-describedby="pair-result"
          />
        </label>
        <button type="submit" className="primary" disabled={busy || code.length < LENGTH}>
          Ghép máy này
        </button>
      </form>
      <p id="pair-result" className={error ? "error" : undefined} role="status">
        {error ?? `Mã gồm ${LENGTH} chữ và số, dùng một lần.`}
      </p>
    </main>
  );
}
