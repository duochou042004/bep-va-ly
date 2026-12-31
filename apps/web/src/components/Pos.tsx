import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { MenuProduct, PosState } from "../api";
import { type Cart, changeOf, formatMoney, type LineView, MAX_QUANTITY, tenderSuggestions, totalOf } from "../pos/cart";
import * as store from "../pos/store";
import { Drawing } from "./Drawing";
import { Login } from "./Login";
import { Notice } from "./Notice";
import { Pair } from "./Pair";
import "./Pos.css";

export function Pos() {
  const view = useSyncExternalStore(store.subscribe, store.getView);
  useEffect(() => void store.start(), []);

  if (view.phase !== "ready" || !view.server) return <Unavailable view={view} />;
  if (!view.server.currentStaff) return <Login view={view} server={view.server} />;
  if (view.server.menu.categories.length === 0)
    return (
      <Notice title="Chưa có món nào đang bán" action="Tải lại menu" onAction={store.refresh}>
        Thêm món vào menu rồi tải lại.
      </Notice>
    );

  const lines = store.cartLines(view);
  const { server, cart } = view;
  return (
    <main className="pos">
      <h1 className="visually-hidden">Bán hàng</h1>
      {view.paying && cart ? (
        <Payment key={cart.orderId} cart={cart} total={totalOf(lines)} blocker={store.payBlocker(view, lines)} />
      ) : (
        <Menu server={server} busy={view.saving === "unsure"} line={lines.find((l) => l.line.key === view.selected)} />
      )}
      <Slip view={view} lines={lines} />
      <footer className="status bar">
        <span className={view.online ? "" : "offline"} role="status">
          {view.online ? "Có mạng" : "Mất mạng, đang thử nối lại"}
        </span>
        <span>Ca của {view.server.currentStaff.name}</span>
        <button type="button" disabled={!view.online || view.saving !== "done"} onClick={store.logout}>
          {view.online ? "Đổi người" : "Mất mạng, chưa đổi người được"}
        </button>
      </footer>
    </main>
  );
}

function Unavailable({ view }: { view: store.View }) {
  if (view.phase === "not-registered")
    return (
      <Pair title="Máy này chưa được đăng ký">
        Xin chủ quán mã ghép rồi nhập ở đây.
        {view.last && ` Đơn ${view.last.request.callNumber} đã thu tiền còn giữ trên máy này, đừng thu lại.`}
      </Pair>
    );
  if (view.phase === "not-pos")
    return (
      <Pair title="Máy này không phải máy bán hàng">
        Mở trang này trên máy ở quầy, hoặc ghép lại máy này bằng mã mới.
      </Pair>
    );
  if (view.phase === "no-storage")
    return <Notice title="Trình duyệt không cho lưu dữ liệu">Tắt chế độ ẩn danh, rồi tải lại trang.</Notice>;
  if (view.phase === "no-answer")
    return (
      <Notice title="Chưa tải được menu" action="Thử lại" onAction={store.refresh}>
        Không liên lạc được với máy chủ. Trang tự thử lại sau mỗi 5 giây.
        {view.last && ` Đơn ${view.last.request.callNumber} đã thu tiền còn giữ trên máy này, đừng thu lại.`}
      </Notice>
    );
  return (
    <main className="pos" aria-busy="true">
      <h1 className="visually-hidden">Bán hàng</h1>
      <div className="menu" aria-hidden="true">
        <div className="categories">
          {[1, 2, 3, 4].map((n) => (
            <span key={n} className="blank" />
          ))}
        </div>
        <div className="products">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <span key={n} className="blank" />
          ))}
        </div>
      </div>
      <div className="slip">
        <p role="status">Đang tải menu…</p>
      </div>
    </main>
  );
}

function Menu({ server, line, busy }: { server: PosState; line?: LineView; busy: boolean }) {
  const { categories } = server.menu;
  const [categoryId, setCategoryId] = useState(categories[0]?.id);
  const category = categories.find((c) => c.id === categoryId) ?? categories[0];
  return (
    <section className="menu" aria-label="Menu">
      <div className="categories">
        {categories.map((c) => (
          <button key={c.id} type="button" aria-pressed={c === category} onClick={() => setCategoryId(c.id)}>
            {c.name}
          </button>
        ))}
        <span className="brand">Bếp & Ly</span>
      </div>
      <ul className="products">
        {category?.products.map((product) => (
          <li key={product.id}>
            <ProductButton product={product} disabled={busy} />
          </li>
        ))}
      </ul>
      {line ? (
        <Options key={line.line.key} view={line} />
      ) : (
        <p className="options hint">Chạm món để thêm vào đơn, rồi chọn size và tùy chọn ở đây.</p>
      )}
    </section>
  );
}

function ProductButton({ product, disabled }: { product: MenuProduct; disabled: boolean }) {
  const price = (product.variants.find((v) => v.isDefault) ?? product.variants[0])?.price ?? 0;
  return (
    <button
      type="button"
      className={product.name.length > 30 ? "long" : ""}
      disabled={disabled || product.soldOut}
      onClick={() => store.addProduct(product)}
    >
      <Drawing name={product.name} />
      <span className="name">{product.name}</span>
      <span className="price">{product.soldOut ? "Tạm hết" : formatMoney(price)}</span>
    </button>
  );
}

function Options({ view: { line, product, groups } }: { view: LineView }) {
  return (
    <section className="options" aria-label={`Tùy chọn cho ${line.name}`}>
      <h2>{line.name}</h2>
      <div className="groups">
        {product && product.variants.length > 1 && (
          <fieldset>
            <legend>Size</legend>
            {product.variants.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={v.id === line.variantId}
                onClick={() => store.editLine(line.key, () => ({ variantId: v.id }))}
              >
                {v.name}
              </button>
            ))}
          </fieldset>
        )}
        {groups.map(({ group, selected }) => (
          <fieldset key={group.id} className={selected.length < group.minSelect ? "missing" : ""}>
            <legend>
              {group.name}
              {selected.length < group.minSelect && ", phải chọn"}
              {group.maxSelect > 1 && `, tối đa ${group.maxSelect}`}
            </legend>
            {group.modifiers.map((m) => {
              const chosen = selected.includes(m);
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={chosen}
                  disabled={!chosen && group.maxSelect > 1 && selected.length >= group.maxSelect}
                  onClick={() => store.toggleOption(line.key, group.id, m.id)}
                >
                  {m.name}
                  {m.priceDelta > 0 && <small> +{formatMoney(m.priceDelta)}</small>}
                </button>
              );
            })}
          </fieldset>
        ))}
        <Note lineKey={line.key} saved={line.note} />
      </div>
    </section>
  );
}

// Giữ chữ đang gõ ở đây: bộ gõ tiếng Việt hỏng nếu ô nhập phải chờ IndexedDB
function Note({ lineKey, saved }: { lineKey: string; saved: string }) {
  const [note, setNote] = useState(saved);
  return (
    <label className="note">
      Ghi chú
      <textarea
        value={note}
        maxLength={200}
        rows={2}
        onChange={(event) => {
          const { value } = event.target;
          setNote(value);
          store.editLine(lineKey, () => ({ note: value }));
        }}
      />
    </label>
  );
}

function Slip({ view, lines }: { view: store.View; lines: LineView[] }) {
  const { cart, last } = view;
  if (last && view.saving === "unsure") return <Unsure entry={last} />;
  if (last) return <Receipt entry={last} saving={view.saving === "sending"} />;

  const blocker = store.payBlocker(view, lines);
  const count = lines.reduce((sum, l) => sum + l.line.quantity, 0);
  return (
    <section className="slip" aria-label="Đơn đang bán">
      <header>
        <h2>
          Đơn <strong>{cart && lines.length > 0 ? cart.callNumber : "mới"}</strong>
        </h2>
        {count > 0 && <span>{count} món</span>}
      </header>
      <ul className="lines">
        {lines.map((l) => (
          <Line key={l.line.key} view={l} selected={l.line.key === view.selected} locked={view.paying} />
        ))}
        {lines.length === 0 && <li className="empty">Chạm món ở bên trái để bắt đầu đơn.</li>}
      </ul>
      {view.removed && !view.paying && (
        <p className="removed" role="status">
          <span>Đã bỏ {view.removed.line.name}</span>
          <button type="button" onClick={store.undoRemove}>
            Hoàn tác
          </button>
        </p>
      )}
      {view.error && (
        <p className="error" role="alert">
          {view.error}
        </p>
      )}
      {cart?.held && (
        <div className="error" role="alert">
          Đơn này đã cầm tiền của khách: khách đưa {formatMoney(cart.held.tendered)}, đã báo thối{" "}
          {formatMoney(cart.held.change)}. Đừng thu lại từ đầu, chỉ thu thêm hoặc trả lại phần chênh.
          <button type="button" onClick={store.returnHeld}>
            Đã trả lại hết tiền cho khách
          </button>
        </div>
      )}
      <p className="total">
        <span>Tổng</span>
        <strong data-testid="total">{formatMoney(totalOf(lines))}</strong>
      </p>
      <button
        type="button"
        className="primary pay"
        disabled={blocker !== null || view.paying}
        onClick={() => store.setPaying(true)}
      >
        {view.paying ? "Đang thu tiền" : "Thu tiền"}
        {blocker && <small>{blocker}</small>}
      </button>
    </section>
  );
}

function Line({ view, selected, locked }: { view: LineView; selected: boolean; locked: boolean }) {
  const { line, item, amount, extras, problem } = view;
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (selected) row.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  const name = `${item.productName} ${item.variantName}`.trim();
  return (
    <li ref={row} className={`line${selected ? " selected" : ""}${problem ? " bad" : ""}`}>
      <button
        type="button"
        className="what"
        aria-pressed={selected}
        disabled={locked}
        onClick={() => store.selectLine(line.key)}
      >
        <span className="name">{name}</span>
        {extras.length > 0 && <span>{extras.join(", ")}</span>}
        {line.note && <span className="written">{line.note}</span>}
        <span>{formatMoney(amount)}</span>
        {problem && <em>{problem}</em>}
      </button>
      <button
        type="button"
        className="step"
        disabled={locked}
        aria-label={line.quantity > 1 ? `Bớt một ${name}` : `Bỏ ${name}`}
        onClick={() => store.decreaseLine(line.key)}
      >
        −
      </button>
      <span className="quantity">{line.quantity}</span>
      <button
        type="button"
        className="step"
        disabled={locked || line.quantity >= MAX_QUANTITY}
        aria-label={`Thêm một ${name}`}
        onClick={() => store.editLine(line.key, (l) => ({ quantity: Math.min(l.quantity + 1, MAX_QUANTITY) }))}
      >
        +
      </button>
    </li>
  );
}

function Receipt({ entry, saving }: { entry: NonNullable<store.View["last"]>; saving: boolean }) {
  const { callNumber, total, payment } = entry.request;
  const change = changeOf(total, payment.cashTendered ?? total);
  return (
    <section className="slip" aria-label={`Đơn ${callNumber}`}>
      <header>
        <h2>
          Đơn <strong>{callNumber}</strong>
        </h2>
        <span role="status">{saving ? "Đang lưu…" : "Đã lưu"}</span>
      </header>
      <div className="change" role="status">
        {change > 0 ? (
          <>
            <p>Thối lại</p>
            <strong data-testid="change">{formatMoney(change)}</strong>
          </>
        ) : (
          <strong data-testid="change">Đủ tiền</strong>
        )}
        <p>
          Tổng {formatMoney(total)}
          {change > 0 && <>, khách đưa {formatMoney(payment.cashTendered ?? total)}</>}
        </p>
      </div>
      <p className="next">Chạm món để bắt đầu đơn kế tiếp.</p>
    </section>
  );
}

function Unsure({ entry }: { entry: NonNullable<store.View["last"]> }) {
  const { callNumber, total, payment } = entry.request;
  const tendered = payment.cashTendered ?? total;
  return (
    <section className="slip" aria-label={`Đơn ${callNumber}`}>
      <header>
        <h2>
          Đơn <strong>{callNumber}</strong>
        </h2>
      </header>
      <div className="unsure" role="alert">
        <h3>Chưa rõ đơn {callNumber} đã lưu chưa</h3>
        <p>
          Máy chủ chưa trả lời. Đừng thu tiền lại, bấm Gửi lại cho tới khi báo đã lưu. Gửi nhiều lần vẫn chỉ có một đơn.
        </p>
        <p>
          Đã thu {formatMoney(tendered)}, thối <strong>{formatMoney(changeOf(total, tendered))}</strong>.
        </p>
      </div>
      <button type="button" className="primary pay" onClick={store.resend}>
        Gửi lại
      </button>
    </section>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0"];

function Payment({ cart, total, blocker }: { cart: Cart; total: number; blocker: string | null }) {
  const [typed, setTyped] = useState("");
  const tendered = Number(typed);
  const type = (value: string) => setTyped(value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 9));
  const accept = (amount: number) => store.pay(cart.orderId, amount);
  const short = tendered < total;
  return (
    <section className="payment" aria-label="Thu tiền mặt">
      <header>
        <button type="button" onClick={() => store.setPaying(false)}>
          Quay lại sửa đơn
        </button>
        <h2>
          Cần thu <strong>{formatMoney(total)}</strong>
        </h2>
      </header>
      <div className="ways">
        <div className="quick">
          <h3>Khách đưa</h3>
          <button type="button" className="primary" disabled={blocker !== null} onClick={() => accept(total)}>
            Đủ tiền
          </button>
          {tenderSuggestions(total).map((amount) => (
            <button key={amount} type="button" disabled={blocker !== null} onClick={() => accept(amount)}>
              {formatMoney(amount)}
            </button>
          ))}
        </div>
        <form
          className="typed"
          onSubmit={(event) => {
            event.preventDefault();
            if (!short && !blocker) accept(tendered);
          }}
        >
          <label>
            Số khác
            <input
              inputMode="none"
              autoComplete="off"
              value={typed && new Intl.NumberFormat("vi-VN").format(tendered)}
              onChange={(event) => type(event.target.value)}
              aria-describedby="typed-result"
            />
          </label>
          <div className="keys">
            {KEYS.map((k) => (
              <button key={k} type="button" onClick={() => type(typed + k)}>
                {k}
              </button>
            ))}
            <button type="button" aria-label="Xóa số cuối" onClick={() => type(typed.slice(0, -1))}>
              ⌫
            </button>
          </div>
          <p id="typed-result" role="status">
            {typed === ""
              ? "Gõ số tiền khách đưa"
              : short
                ? `Còn thiếu ${formatMoney(total - tendered)}`
                : `Thối lại ${formatMoney(changeOf(total, tendered))}`}
          </p>
          <button type="submit" disabled={short || blocker !== null}>
            Thu số này
          </button>
        </form>
      </div>
      {blocker && (
        <p className="error" role="alert">
          {blocker}
        </p>
      )}
    </section>
  );
}
