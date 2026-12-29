import { HubConnectionBuilder } from "@microsoft/signalr";
import { useEffect, useState } from "react";
import { formatTime } from "../formatTime";

// Trang chủ để xem máy này đã nối được chưa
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
    connection.onreconnecting(() => setRealtime("Mất kết nối, đang thử lại"));
    connection.onreconnected(() => setRealtime("Đã nối"));
    connection.onclose(() => setRealtime("Mất kết nối"));
    connection.start().then(
      () => setRealtime("Đã nối"),
      () => {
        if (!abort.signal.aborted) setRealtime("Chưa nối được. Máy này có thể chưa đăng ký");
      },
    );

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
