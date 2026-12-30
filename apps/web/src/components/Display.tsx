import { useEffect, useState } from "react";
import { load, start } from "../activeOrders";
import type { ActiveOrder, ActiveOrders } from "../api";
import { inProgress, justReady } from "../kds/cards";
import { Notice } from "./Notice";
import "./Display.css";

// Quá lâu chưa tải lại được thì số có thể đã cũ (GS-2)
const STALE_MS = 30_000;
// Hai số một hàng, năm hàng, để từ xa không đọc dính số này sang số kia
const FITS = 10;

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
    return <Notice title="Máy này chưa được đăng ký">Nhờ chủ quán đăng ký máy, rồi tải lại trang.</Notice>;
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
      <Column title="Đang làm" empty="Chưa có đơn" orders={orders && inProgress(orders)} />
      <Column title="Mời lấy" empty="Chưa có món xong" orders={orders && justReady(orders, orders.length)} />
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

function Column({ title, empty, orders }: { title: string; empty: string; orders?: ActiveOrder[] }) {
  const more = (orders?.length ?? 0) - FITS;
  return (
    <section aria-label={title}>
      <header>
        <h2>{title}</h2>
        {more > 0 && <p>và {more} số nữa</p>}
      </header>
      {orders?.length === 0 && <p>{empty}</p>}
      <ul>
        {orders?.slice(0, FITS).map((order) => (
          <li key={order.id}>{order.callNumber}</li>
        ))}
      </ul>
    </section>
  );
}
