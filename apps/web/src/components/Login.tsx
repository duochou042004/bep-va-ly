import { useEffect, useRef, useState } from "react";
import type { PosState } from "../api";
import * as store from "../pos/store";
import "./Login.css";

const PIN_LENGTH = 6;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

// Chạm tên, gõ PIN, đủ sáu số là vào (TK-2)
export function Login({ view, server }: { view: store.View; server: PosState }) {
  const only = server.staff.length === 1 ? server.staff[0]?.id : undefined;
  const [staffId, setStaffId] = useState(only);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const locked = busy || !staffId;
  useEffect(() => {
    if (!locked) input.current?.focus();
  }, [locked]);

  async function type(value: string) {
    const next = value.replace(/\D/g, "").slice(0, PIN_LENGTH);
    if (locked) return;
    setPin(next);
    if (next.length < PIN_LENGTH) return;
    setBusy(true);
    setError(await store.login(staffId, next));
    setPin("");
    setBusy(false);
  }

  const name = server.staff.find((s) => s.id === staffId)?.name;
  return (
    <main className="pos login">
      <section aria-label="Chọn người">
        <h1>Ai đang bán?</h1>
        <ul>
          {server.staff.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                aria-pressed={s.id === staffId}
                disabled={busy}
                onClick={() => {
                  setStaffId(s.id);
                  setPin("");
                  setError(null);
                }}
              >
                {s.name}
              </button>
            </li>
          ))}
        </ul>
        {view.last && view.saving === "unsure" && (
          <p className="error" role="alert">
            Đơn {view.last.request.callNumber} đã thu tiền còn giữ trên máy này, đừng thu lại. Đăng nhập xong máy tự gửi
            lại.
          </p>
        )}
      </section>
      <section className="slip" aria-label="Nhập PIN">
        <label>
          {name ? `PIN của ${name}` : "Chạm tên trước"}
          <input
            ref={input}
            className="pin"
            inputMode="none"
            autoComplete="off"
            disabled={locked}
            value={pin}
            onChange={(event) => void type(event.target.value)}
            aria-describedby="pin-result"
          />
        </label>
        <p id="pin-result" className={error ? "error" : undefined} role="status">
          {error ?? (busy ? "Đang kiểm tra…" : `PIN gồm ${PIN_LENGTH} số.`)}
        </p>
        <div className="keys">
          {KEYS.map((k) => (
            <button key={k} type="button" disabled={locked} onClick={() => void type(pin + k)}>
              {k}
            </button>
          ))}
          <span />
          <button type="button" disabled={locked} onClick={() => void type(`${pin}0`)}>
            0
          </button>
          <button type="button" aria-label="Xóa số cuối" disabled={locked} onClick={() => void type(pin.slice(0, -1))}>
            ⌫
          </button>
        </div>
      </section>
    </main>
  );
}
