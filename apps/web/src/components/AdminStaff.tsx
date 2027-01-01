import { useState } from "react";
import { createStaff, type StaffRow, updateStaff } from "../api";
import type { Act } from "./Admin";

const PIN_LENGTH = 6;

export function AdminStaff({ staff, locked, act }: { staff: StaffRow[]; locked: boolean; act: Act }) {
  // "new" là đang thêm người mới
  const [open, setOpen] = useState<string | null>(null);
  const close = () => setOpen(null);
  const setActive = (s: StaffRow, isActive: boolean) =>
    act((signal) => updateStaff({ path: { id: s.id }, body: { name: s.name, pin: null, isActive }, signal }));

  const rows = (people: StaffRow[]) => (
    <ul>
      {people.map((s) => (
        <li key={s.id}>
          <h3>{s.name}</h3>
          <p>{s.role === "owner" ? "Chủ" : s.isActive ? "Nhân viên" : "Đã nghỉ, không đăng nhập được"}</p>
          {open === s.id ? (
            <StaffForm
              label={`Sửa ${s.name}`}
              name={s.name}
              locked={locked}
              onCancel={close}
              onSave={async (name, pin) => {
                const body = { name, pin: pin || null, isActive: s.isActive };
                if (await act((signal) => updateStaff({ path: { id: s.id }, body, signal }))) close();
              }}
            />
          ) : (
            <div className="actions">
              {s.isActive && (
                <button type="button" disabled={locked} onClick={() => setOpen(s.id)}>
                  Sửa, đổi PIN<span className="visually-hidden"> của {s.name}</span>
                </button>
              )}
              {s.role !== "owner" && (
                <button type="button" disabled={locked} onClick={() => void setActive(s, !s.isActive)}>
                  {s.isActive ? "Cho nghỉ" : "Cho làm lại"}
                  <span className="visually-hidden">: {s.name}</span>
                </button>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );

  const resting = staff.filter((s) => !s.isActive);
  return (
    <section aria-label="Nhân viên">
      <h2>Đang làm</h2>
      {rows(staff.filter((s) => s.isActive))}
      {open === "new" ? (
        <StaffForm
          label="Thêm nhân viên"
          name=""
          pinRequired
          locked={locked}
          onCancel={close}
          onSave={async (name, pin) => {
            if (await act((signal) => createStaff({ body: { name, pin }, signal }))) close();
          }}
        />
      ) : (
        !open && (
          <button type="button" className="primary wide" disabled={locked} onClick={() => setOpen("new")}>
            Thêm nhân viên
          </button>
        )
      )}
      {resting.length > 0 && (
        <>
          <h2>Đã nghỉ</h2>
          {rows(resting)}
        </>
      )}
    </section>
  );
}

function StaffForm(props: {
  label: string;
  name: string;
  pinRequired?: boolean;
  locked: boolean;
  onCancel: () => void;
  onSave: (name: string, pin: string) => Promise<void>;
}) {
  const [name, setName] = useState(props.name);
  const [pin, setPin] = useState("");
  const pinReady = pin.length === PIN_LENGTH || (!pin && !props.pinRequired);
  return (
    <form
      aria-label={props.label}
      onSubmit={(event) => {
        event.preventDefault();
        void props.onSave(name, pin);
      }}
    >
      <label>
        Tên
        <input maxLength={40} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label>
        {props.pinRequired ? "PIN" : "PIN mới"}
        <input
          className="digits"
          inputMode="numeric"
          autoComplete="off"
          aria-describedby="pin-hint"
          value={pin}
          onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, PIN_LENGTH))}
        />
      </label>
      <p id="pin-hint">
        {props.pinRequired
          ? `PIN gồm ${PIN_LENGTH} số, dùng ở máy bán hàng.`
          : "Để trống là giữ PIN cũ. Đổi PIN thì người này phải đăng nhập lại ở máy bán hàng."}
      </p>
      <div className="actions">
        <button type="button" onClick={props.onCancel}>
          Bỏ qua
        </button>
        <button type="submit" className="primary" disabled={props.locked || !name.trim() || !pinReady}>
          Lưu
        </button>
      </div>
    </form>
  );
}
