import { useEffect, useState } from "react";
import { load, start } from "../activeOrders";
import type { ActiveItem, ActiveOrder, ActiveOrders } from "../api";
import { inProgress, justReady } from "../kds/cards";
import { Drawing } from "./Drawing";
import { Notice } from "./Notice";
import { Pair } from "./Pair";
import "./Display.css";

// Quá lâu chưa tải lại được thì số có thể đã cũ (GS-2)
const STALE_MS = 30_000;
// Năm số một hàng, hai hàng, để từ xa không đọc dính số này sang số kia
const FITS = 10;
const ROW = 5;
// Ít đơn thì số trên kệ "Mời lấy" to hơn nữa
const FEW = 3;
// Mỗi đơn có chỗ cho ba hình trên kệ
const DRAWINGS = 3;
// Vắng khách thì kệ bày món của quán. Chỉ một kệ trống thì bày ly rỗng, để không ai tưởng là món của mình
const READY_SHELF = ["Cà phê sữa đá", "Trà đào", "Bạc xỉu", "Matcha đá xay", "Trà vải", "Cà phê muối", "Trà tắc"];
const MAKING_SHELF = [
  "Latte",
  "Croissant bơ",
  "Trà sen vàng",
  "Socola đá xay",
  "Tiramisu",
  "Trà sữa truyền thống",
  "Cold brew",
  "Bánh chuối",
  "Cà phê đá xay",
];

type Loaded = { data: ActiveOrders; at: number };

export function Display() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState<"no-answer" | "not-registered" | null>(null);
  // Nối lại hub chưa đủ để hết cảnh báo, phải tải được đơn trong lúc hub đang nối
  const [hubLost, setHubLost] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => {
    start({
      loaded: (data, live) => {
        setLoaded({ data, at: performance.now() });
        setProblem(null);
        if (live) setHubLost(false);
      },
      failed: (failure) => setProblem(failure ? "not-registered" : "no-answer"),
      hubLost: () => setHubLost(true),
    });
    const timer = setInterval(() => setNow(performance.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (problem === "not-registered")
    return <Pair title="Máy này chưa được đăng ký">Xin chủ quán mã ghép rồi nhập ở đây.</Pair>;
  if (!loaded && problem)
    return (
      <Notice title="Chưa tải được số" action="Thử lại" onAction={load}>
        Không liên lạc được với máy chủ. Trang tự thử lại sau mỗi 5 giây.
      </Notice>
    );

  const stale = loaded !== null && (hubLost || now - loaded.at > STALE_MS);
  const orders = loaded?.data.orders;
  return (
    <main className={stale ? "display stale" : "display"} aria-busy={!loaded}>
      <h1 className="visually-hidden">Gọi số</h1>
      <Shelf
        title="Mời lấy"
        empty="Chưa có món xong"
        orders={orders && justReady(orders, orders.length)}
        display={READY_SHELF}
        quiet={orders?.length === 0}
      />
      <Shelf
        title="Đang làm"
        empty="Chưa có đơn"
        orders={orders && inProgress(orders)}
        display={MAKING_SHELF}
        quiet={orders?.length === 0}
      />
      <footer className="bar">
        <strong>Bếp & Ly</strong>
        <p role="status">
          {!loaded && "Đang tải số…"}
          {stale && "Mất kết nối, số có thể đã cũ. Xin nghe nhân viên gọi số"}
        </p>
      </footer>
    </main>
  );
}

type ShelfProps = { title: string; empty: string; orders?: ActiveOrder[]; display: string[]; quiet: boolean };

function Shelf({ title, empty, orders, display, quiet }: ShelfProps) {
  const count = orders?.length ?? 0;
  return (
    <section aria-label={title}>
      <header>
        <h2>{title}</h2>
        {count > FITS && <p>và {count - FITS} số nữa</p>}
      </header>
      {orders && count === 0 && (
        <>
          <p>{empty}</p>
          <div className="glasses">
            {display.map((name) => (
              <Drawing key={name} name={quiet ? name : ""} />
            ))}
          </div>
        </>
      )}
      {orders && count > 0 && (
        <ul className={count > ROW ? "two-rows" : count <= FEW ? "few" : undefined}>
          {orders.slice(0, FITS).map((order) => (
            <li key={order.id}>
              {count <= ROW && <Glasses items={order.items} />}
              {order.callNumber}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Món chưa pha xong thì ly nhạt, xong món nào đầy ly món đó
function Glasses({ items }: { items: ActiveItem[] }) {
  const all = items.flatMap((item) =>
    Array.from({ length: item.quantity }, (_, i) => ({ ...item, id: `${item.id} ${i}` })),
  );
  const drawn = all.length > DRAWINGS ? all.slice(0, DRAWINGS - 1) : all;
  return (
    <div className="glasses" aria-hidden="true">
      {drawn.map((item) => (
        <span key={item.id} className={item.doneAt ? undefined : "pending"}>
          <Drawing name={item.productName} />
        </span>
      ))}
      {all.length > drawn.length && <b>+{all.length - drawn.length}</b>}
    </div>
  );
}
