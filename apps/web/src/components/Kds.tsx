import { useEffect, useState, useSyncExternalStore } from "react";
import { load, serverNow } from "../activeOrders";
import type { ActiveItem, ActiveOrder } from "../api";
import { cardState, inProgress, justReady, waitedMinutes } from "../kds/cards";
import * as store from "../kds/store";
import { Drawing } from "./Drawing";
import { Notice } from "./Notice";
import { Pair } from "./Pair";
import "./Kds.css";

const UNDO_COUNT = 3;

export function Kds() {
  const view = useSyncExternalStore(store.subscribe, store.getView);
  const [, tick] = useState(0);
  useEffect(() => {
    store.start();
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  if (view.phase === "not-registered")
    return <Pair title="Máy này chưa được đăng ký">Xin chủ quán mã ghép rồi nhập ở đây.</Pair>;
  if (view.phase === "not-kds")
    return (
      <Pair title="Máy này không phải máy pha chế">
        Mở trang này trên máy ở quầy pha, hoặc ghép lại máy này bằng mã mới.
      </Pair>
    );
  if (view.phase === "no-answer")
    return (
      <Notice title="Chưa tải được đơn" action="Thử lại" onAction={load}>
        Không liên lạc được với máy chủ. Trang tự thử lại sau mỗi 5 giây.
      </Notice>
    );
  if (!view.data)
    return (
      <main className="kds" aria-busy="true">
        <h1 className="visually-hidden">Pha chế</h1>
        <div className="cards" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <span key={n} className="blank" />
          ))}
        </div>
        <footer className="bar">
          <span role="status">Đang tải đơn…</span>
        </footer>
      </main>
    );

  const orders = inProgress(view.data.orders);
  const ready = justReady(view.data.orders, UNDO_COUNT);
  return (
    <main className="kds">
      <h1 className="visually-hidden">Pha chế</h1>
      {orders.length > 0 ? (
        <ul className="cards">
          {orders.map((order) => (
            <Card key={order.id} order={order} view={view} />
          ))}
        </ul>
      ) : (
        <p className="empty">Chưa có đơn nào phải làm.</p>
      )}
      <footer className="bar">
        {view.error && (
          <p className="error" role="alert">
            {view.error}
          </p>
        )}
        {ready.length > 0 && <span>Vừa xong</span>}
        {ready.map((order) => (
          <button
            key={order.id}
            type="button"
            disabled={!view.online || view.busy.includes(order.id)}
            onClick={() => store.markOrder(order.id, false)}
          >
            <strong>{order.callNumber}</strong> Hoàn tác
          </button>
        ))}
        <span className={view.online ? "network" : "network offline"} role="status">
          {view.online ? `${orders.length} đơn đang làm` : "Mất mạng, đơn mới chưa hiện được. Đang thử nối lại"}
        </span>
      </footer>
    </main>
  );
}

function Card({ order, view }: { order: ActiveOrder; view: store.View }) {
  const now = serverNow();
  const state = cardState(order, now, view.noTicket);
  // Thẻ sáng nhờ "Không có phiếu" lúc mất mạng thì pha được, còn bấm xong phải chờ server ghi nhận
  const locked = !view.online || !order.confirmedAt || view.busy.includes(order.id);
  return (
    <li className={`card ${state}`} aria-label={`Đơn ${order.callNumber}`}>
      <header className={order.callNumber.length > 3 ? "long" : ""}>
        <h2>{order.callNumber}</h2>
        <span>{waitedMinutes(order, now)} phút</span>
      </header>
      {/* Khung KIỂM PHIẾU chồng lên các món đang ẩn, để thẻ không đổi cỡ và không đẩy thẻ khác */}
      <div className="body">
        <ul className="items">
          {order.items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={item.doneAt !== null}
                disabled={locked || view.busy.includes(item.id)}
                onClick={() => store.markItem(order.id, item.id, item.doneAt === null)}
              >
                <Item item={item} />
              </button>
            </li>
          ))}
        </ul>
        {state === "check" && (
          <div className="check">
            <h3>Kiểm phiếu</h3>
            <p>Có phiếu dải đen {order.callNumber} thì pha theo phiếu, không bấm gì.</p>
          </div>
        )}
      </div>
      {state === "waiting" && <p className="wait">Chờ máy bán hàng</p>}
      {state === "check" && (
        <button type="button" onClick={() => store.noTicketFor(order.id)}>
          Không có phiếu, pha theo KDS
        </button>
      )}
      {state === "go" && (
        <button type="button" className="finish" disabled={locked} onClick={() => store.markOrder(order.id, true)}>
          Xong đơn
        </button>
      )}
    </li>
  );
}

function Item({ item }: { item: ActiveItem }) {
  return (
    <>
      <span className="quantity">{item.quantity}</span>
      <Drawing name={item.productName} />
      <span className="what">
        <span className="name">{`${item.productName} ${item.variantName}`.trim()}</span>
        {item.modifiers.length > 0 && <span>{item.modifiers.join(", ")}</span>}
        {item.note && <span className="written">{item.note}</span>}
      </span>
      <span className="tick" aria-hidden="true">
        {item.doneAt ? "✓" : ""}
      </span>
    </>
  );
}
