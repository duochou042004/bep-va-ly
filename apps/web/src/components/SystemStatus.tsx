import { HubConnectionBuilder } from "@microsoft/signalr";
import { useEffect, useState } from "react";
import { formatTime } from "../formatTime";

// Trang thử của khung repo (NM-4), thay bằng màn hình thật từ T-003
export function SystemStatus() {
  const [database, setDatabase] = useState("Đang kiểm tra…");
  const [realtime, setRealtime] = useState("Đang kết nối…");

  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/health", { signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const { databaseTime } = (await response.json()) as { databaseTime: string };
        setDatabase(`Đã nối, ${formatTime(databaseTime, "Asia/Ho_Chi_Minh")}`);
      })
      .catch(() => {
        if (!abort.signal.aborted) setDatabase("Lỗi, chưa đọc được");
      });

    const connection = new HubConnectionBuilder().withUrl("/hubs/store").withAutomaticReconnect().build();
    connection.on("test", setRealtime);
    connection.onclose(() => setRealtime("Mất kết nối"));
    connection.start().catch(() => {
      if (!abort.signal.aborted) setRealtime("Lỗi, chưa kết nối được");
    });

    return () => {
      abort.abort();
      void connection.stop();
    };
  }, []);

  return (
    <dl aria-live="polite">
      <dt>Cơ sở dữ liệu</dt>
      <dd data-testid="database">{database}</dd>
      <dt>Tin từ máy chủ</dt>
      <dd data-testid="realtime">{realtime}</dd>
    </dl>
  );
}
