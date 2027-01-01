import { useEffect, useRef, useState } from "react";
import { createDevice, createPairingCode, type DeviceRow, revokeDevice } from "../api";
import type { Act } from "./Admin";

const KINDS = { pos: "Bán hàng", kds: "Pha chế", display: "Gọi số" } as const;
type Kind = keyof typeof KINDS;
const POLL_MS = 5000;

// before: lúc ghép trước đó, khác đi nghĩa là mã đã được dùng
type Code = { deviceId: string; code: string; before: string | null };

export function AdminDevices(props: { devices: DeviceRow[]; locked: boolean; act: Act; reload: () => Promise<void> }) {
  const { devices, locked, act, reload } = props;
  const [code, setCode] = useState<Code | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("pos");

  const shown = useRef<HTMLDivElement>(null);
  const waiting = devices.some((d) => d.id === code?.deviceId && d.registeredAt === code.before);
  useEffect(() => {
    if (!waiting) return;
    shown.current?.scrollIntoView({ block: "center" });
    // Máy kia nhập mã xong thì trang này tự biết
    const timer = setInterval(() => void reload(), POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, reload]);

  async function add() {
    const result = await act((signal) => createDevice({ body: { name, kind }, signal }));
    if (!result?.data) return;
    setCode({ ...result.data, before: null });
    setAdding(false);
    setName("");
  }

  async function newCode(device: DeviceRow) {
    const result = await act((signal) => createPairingCode({ path: { id: device.id }, signal }));
    if (result?.data) setCode({ ...result.data, before: device.registeredAt });
  }

  return (
    <section aria-label="Thiết bị">
      {devices.length === 0 && <p>Chưa có máy nào. Thêm máy bán hàng trước.</p>}
      <ul>
        {devices.map((d) => (
          <li key={d.id}>
            <h2>{d.name}</h2>
            <p>
              {KINDS[d.kind as Kind]}
              {d.callLetter && `, số gọi chữ ${d.callLetter}`}.{" "}
              {d.registeredAt ? `Ghép ngày ${new Date(d.registeredAt).toLocaleDateString("vi-VN")}.` : "Chưa ghép."}
            </p>
            {waiting && code?.deviceId === d.id && (
              <div className="code" ref={shown} role="status">
                <strong>
                  {code.code.slice(0, 4)}-{code.code.slice(4)}
                </strong>
                <p>
                  Trên máy đó, mở {location.origin}/{d.kind} rồi nhập mã. Dùng một lần, trong 10 phút.
                  {d.registeredAt && " Máy cũ dùng được tới khi máy mới nhập mã."}
                </p>
              </div>
            )}
            {revoking === d.id ? (
              <div className="confirm">
                <p className="error">
                  Thu hồi rồi thì máy này không dùng được nữa, muốn dùng lại phải thêm máy mới. Còn đơn chưa gửi thì chờ
                  gửi xong đã.
                </p>
                <div className="actions">
                  <button type="button" disabled={locked} onClick={() => setRevoking(null)}>
                    Giữ lại
                  </button>
                  <button
                    type="button"
                    className="danger"
                    disabled={locked}
                    onClick={async () => {
                      if (await act((signal) => revokeDevice({ path: { id: d.id }, signal }))) setRevoking(null);
                    }}
                  >
                    Thu hồi {d.name}
                  </button>
                </div>
              </div>
            ) : (
              <div className="actions">
                <button type="button" disabled={locked} onClick={() => void newCode(d)}>
                  Lấy mã ghép<span className="visually-hidden"> cho {d.name}</span>
                </button>
                <button type="button" disabled={locked} onClick={() => setRevoking(d.id)}>
                  Thu hồi…<span className="visually-hidden"> {d.name}</span>
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {adding ? (
        <form
          aria-label="Thêm máy"
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
        >
          <label>
            Tên máy
            <input maxLength={40} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <fieldset>
            <legend>Máy dùng để</legend>
            {(Object.keys(KINDS) as Kind[]).map((k) => (
              <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>
                {KINDS[k]}
              </button>
            ))}
          </fieldset>
          <div className="actions">
            <button type="button" onClick={() => setAdding(false)}>
              Bỏ qua
            </button>
            <button type="submit" className="primary" disabled={locked || !name.trim()}>
              Thêm và lấy mã
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="primary wide" disabled={locked} onClick={() => setAdding(true)}>
          Thêm máy
        </button>
      )}
    </section>
  );
}
