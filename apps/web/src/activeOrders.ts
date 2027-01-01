import { HubConnectionBuilder, HubConnectionState } from "@microsoft/signalr";
import { type ActiveOrders, getActiveOrders } from "./api";
import { type Failure, failureOf, NO_ANSWER_MS } from "./failure";

// Đơn đang làm và sẵn sàng, dùng chung cho KDS và màn hình gọi số. Mỗi trang gọi start một lần
const POLL_MS = 15_000;
const RETRY_MS = 5000;

type Handlers = {
  // live: hub đang nối lúc tải xong
  loaded: (data: ActiveOrders, live: boolean) => void;
  // null là mất phản hồi, còn lại là máy chủ từ chối
  failed: (failure: Failure | null) => void;
  hubLost?: () => void;
};
let handlers: Handlers;

// Giờ server, đi tiếp theo đồng hồ đếm của trình duyệt nên máy sai giờ hay chỉnh giờ đều không ảnh hưởng
let clock = { server: 0, at: 0 };
export const serverNow = () => clock.server + performance.now() - clock.at;

let timer: ReturnType<typeof setTimeout> | undefined;

async function fetchOnce() {
  const { data, error, response } = await getActiveOrders({ signal: AbortSignal.timeout(NO_ANSWER_MS) });
  clearTimeout(timer);
  timer = setTimeout(() => void load(), data?.serverTime ? POLL_MS : RETRY_MS);
  if (data?.serverTime) {
    clock = { server: Date.parse(data.serverTime), at: performance.now() };
    handlers.loaded(data, connection.state === HubConnectionState.Connected);
  } else handlers.failed(failureOf(error, response));
}

// Gọi lúc đang tải thì gộp thành một lần tải thêm
let again = false;
let running: Promise<void> | null = null;
export function load(): Promise<void> {
  again = true;
  running ??= (async () => {
    try {
      while (again) {
        again = false;
        await fetchOnce();
      }
    } finally {
      running = null;
    }
  })();
  return running;
}

// Hub chỉ để biết sớm. Nối không được thì vẫn đúng nhờ hỏi lại mỗi 15 giây (QD-08)
const connection = new HubConnectionBuilder()
  .withUrl("/hubs/store")
  .withAutomaticReconnect({ nextRetryDelayInMilliseconds: () => RETRY_MS })
  .build();

function listen() {
  connection.on("changed", ({ topic }: { topic: string }) => {
    if (topic === "orders") void load();
  });
  // Mất tin lúc đứt, và cũng để biết sớm là đang mất mạng
  connection.onreconnecting(() => {
    handlers.hubLost?.();
    void load();
  });
  connection.onreconnected(() => void load());
  const connect = () =>
    connection.start().then(load, () => {
      handlers.hubLost?.();
      setTimeout(connect, RETRY_MS);
    });
  // Server chủ động ngắt khi máy bị thu hồi hay thay máy. Thư viện không tự nối lại trong trường hợp này
  connection.onclose(() => {
    handlers.hubLost?.();
    void load();
    setTimeout(connect, RETRY_MS);
  });
  void connect();
}

export function start(on: Handlers) {
  handlers = on;
  window.addEventListener("online", () => void load());
  window.addEventListener("offline", () => void load());
  void load();
  listen();
}
