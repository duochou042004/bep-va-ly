import { useCallback, useEffect, useState } from "react";
import { type DeviceRow, listDevices, listStaff, loginAdmin, logoutAdmin, type StaffRow } from "../api";
import { failureOf, NO_ANSWER_MS } from "../failure";
import { AdminDevices } from "./AdminDevices";
import { AdminStaff } from "./AdminStaff";
import { Notice } from "./Notice";
import "./Admin.css";

const RETRY_MS = 5000;
const MESSAGES: Record<string, string> = {
  LOGIN_FAILED: "Sai email, mật khẩu hoặc mã xác thực. Mỗi mã chỉ dùng một lần. Sai 5 lần thì phải chờ 5 phút.",
  RATE_LIMITED: "Thử quá nhiều lần. Chờ một phút rồi đăng nhập lại.",
  VALIDATION_FAILED: "Có chỗ chưa hợp lệ. Xem lại rồi thử lại.",
  NOT_FOUND: "Mục này không còn nữa. Danh sách vừa được tải lại.",
};

type Result<T> = { data?: T; error?: unknown; response?: Response };
export type Act = <T>(call: (signal: AbortSignal) => Promise<Result<T>>) => Promise<Result<T> | null>;
type Lists = { devices: DeviceRow[]; staff: StaffRow[] };

// Trang quản trị cho điện thoại của chủ: đăng nhập hai lớp, thiết bị, nhân viên (TK-1, TK-2, TK-3)
export function Admin() {
  const [phase, setPhase] = useState<"loading" | "login" | "no-answer" | "ready">("loading");
  const [lists, setLists] = useState<Lists>({ devices: [], staff: [] });
  const [online, setOnline] = useState(true);
  const [tab, setTab] = useState<"devices" | "staff">("devices");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const signal = AbortSignal.timeout(NO_ANSWER_MS);
    const [devices, staff] = await Promise.all([listDevices({ signal }), listStaff({ signal })]);
    if (Array.isArray(devices.data) && Array.isArray(staff.data)) {
      setLists({ devices: devices.data, staff: staff.data });
      setOnline(true);
      setPhase("ready");
    } else if (devices.response?.status === 401 || staff.response?.status === 401) setPhase("login");
    else {
      setOnline(false);
      setPhase((now) => (now === "ready" ? now : "no-answer"));
    }
  }, []);

  useEffect(() => {
    const reload = () => void load();
    reload();
    window.addEventListener("online", reload);
    window.addEventListener("offline", reload);
    return () => {
      window.removeEventListener("online", reload);
      window.removeEventListener("offline", reload);
    };
  }, [load]);
  useEffect(() => {
    if (online) return;
    const timer = setInterval(() => void load(), RETRY_MS);
    return () => clearInterval(timer);
  }, [online, load]);

  // Trả null khi chưa làm được, lời báo đã hiện sẵn
  const act: Act = async (call) => {
    setBusy(true);
    setError(null);
    const result = await call(AbortSignal.timeout(NO_ANSWER_MS));
    const failure = failureOf(result.error, result.response);
    const ok = result.response?.ok === true;
    if (!ok)
      setError(
        failure?.code === "SESSION_REQUIRED"
          ? "Hết phiên quản trị. Đăng nhập lại."
          : failure
            ? (MESSAGES[failure.code] ?? `Máy chủ từ chối (${failure.code}).`)
            : "Không có phản hồi nên chưa rõ đã lưu chưa. Xem lại danh sách trước khi thử lại.",
      );
    await load();
    setBusy(false);
    return ok ? result : null;
  };

  if (phase === "loading")
    return (
      <main className="admin" aria-busy="true">
        <h1>Quản trị</h1>
        <p role="status">Đang tải…</p>
      </main>
    );
  if (phase === "no-answer")
    return (
      <Notice title="Không liên lạc được với máy chủ" action="Thử lại" onAction={() => void load()}>
        Kiểm tra mạng của điện thoại. Trang tự thử lại mỗi 5 giây.
      </Notice>
    );
  if (phase === "login") return <AdminLogin error={error} setError={setError} onDone={load} />;

  const locked = busy || !online;
  return (
    <main className="admin">
      <header>
        <h1>Quản trị</h1>
        <button type="button" disabled={locked} onClick={() => void act((signal) => logoutAdmin({ signal }))}>
          Thoát
        </button>
      </header>
      <nav aria-label="Trang quản trị">
        {(["devices", "staff"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={t === tab}
            onClick={() => {
              setTab(t);
              setError(null);
            }}
          >
            {t === "devices" ? "Thiết bị" : "Nhân viên"}
          </button>
        ))}
      </nav>
      {!online && (
        <p className="error" role="alert">
          Mất mạng, chưa sửa được
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {tab === "devices" ? (
        <AdminDevices devices={lists.devices} locked={locked} act={act} reload={load} />
      ) : (
        <AdminStaff staff={lists.staff} locked={locked} act={act} />
      )}
    </main>
  );
}

function AdminLogin(props: {
  error: string | null;
  setError: (error: string | null) => void;
  onDone: () => Promise<void>;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    props.setError(null);
    const { error, response } = await loginAdmin({
      body: { email, password, totpCode },
      signal: AbortSignal.timeout(NO_ANSWER_MS),
    });
    if (response?.ok) return props.onDone();
    const failure = failureOf(error, response);
    props.setError(
      failure
        ? (MESSAGES[failure.code] ?? `Máy chủ từ chối (${failure.code}).`)
        : "Không liên lạc được với máy chủ. Chờ mã xác thực mới rồi thử lại.",
    );
    setTotpCode("");
    setBusy(false);
  }

  return (
    <main className="admin">
      <h1>Đăng nhập quản trị</h1>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label>
          Email
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label>
          Mật khẩu
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <label>
          Mã xác thực
          <input
            className="digits"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            aria-describedby="totp-hint"
            value={totpCode}
            onChange={(event) => setTotpCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          />
        </label>
        <p id="totp-hint">Sáu số trong ứng dụng xác thực trên điện thoại.</p>
        {props.error && (
          <p className="error" role="alert">
            {props.error}
          </p>
        )}
        <button type="submit" className="primary" disabled={busy || !email || !password || totpCode.length < 6}>
          Đăng nhập
        </button>
      </form>
    </main>
  );
}
