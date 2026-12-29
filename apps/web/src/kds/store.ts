import { HubConnectionBuilder } from "@microsoft/signalr";
import { type ActiveOrders, confirmOrder, getActiveOrders, setItemDone, setOrderReady } from "../api";
import { failureOf, NO_ANSWER_MS } from "../failure";
import { cardsMoved } from "./cards";

const POLL_MS = 15_000;
const OFFLINE_RETRY_MS = 5000;
const NO_TICKET_KEY = "bvl-kds-no-ticket";
// Thẻ vừa xong biến mất, thẻ sau dồn vào đúng chỗ đó: chạm đúp sẽ bấm nhầm đơn khác
const DOUBLE_TAP_MS = 500;

export type View = {
  phase: "loading" | "ready" | "no-answer" | "not-registered" | "not-kds";
  data: ActiveOrders | null;
  online: boolean;
  // Đơn đã bấm "Không có phiếu" mà server chưa ghi nhận
  noTicket: string[];
  // Mã món hoặc mã đơn đang gửi
  busy: string[];
  error: string | null;
};

let view: View = { phase: "loading", data: null, online: true, noTicket: [], busy: [], error: null };
const listeners = new Set<() => void>();
const set = (changes: Partial<View>) => {
  view = { ...view, ...changes };
  for (const listener of listeners) listener();
};
export const getView = () => view;
export const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Giờ server, đi tiếp theo đồng hồ đếm của trình duyệt nên tablet sai giờ hay chỉnh giờ đều không ảnh hưởng
let clock = { server: 0, at: 0 };
export const serverNow = () => clock.server + performance.now() - clock.at;

let tapsIgnoredUntil = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

async function fetchOnce() {
  const { data, error, response } = await getActiveOrders({ signal: AbortSignal.timeout(NO_ANSWER_MS) });
  clearTimeout(timer);
  timer = setTimeout(() => void load(), data?.serverTime ? POLL_MS : OFFLINE_RETRY_MS);
  if (data?.serverTime) {
    clock = { server: Date.parse(data.serverTime), at: performance.now() };
    if (view.data && cardsMoved(view.data.orders, data.orders)) tapsIgnoredUntil = performance.now() + DOUBLE_TAP_MS;
    // Máy không phải KDS vẫn đọc được đơn, nên tải được không xóa lời báo đó
    set({ data, online: true, phase: view.phase === "not-kds" ? "not-kds" : "ready" });
    // Server đã ghi nhận, hoặc đơn đã rời KDS
    const waiting = new Set(data.orders.filter((o) => !o.confirmedAt).map((o) => o.id));
    if (view.noTicket.some((id) => !waiting.has(id))) keepNoTicket(view.noTicket.filter((id) => waiting.has(id)));
    void sendNoTicket();
  } else if (failureOf(error, response)) set({ phase: "not-registered" });
  else set({ online: false, phase: view.data ? view.phase : "no-answer" });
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

function keepNoTicket(noTicket: string[]) {
  localStorage.setItem(NO_TICKET_KEY, JSON.stringify(noTicket));
  set({ noTicket });
}

async function sendNoTicket() {
  for (const id of view.noTicket) {
    const { data, error, response } = await confirmOrder({ path: { id }, signal: AbortSignal.timeout(NO_ANSWER_MS) });
    if (data?.id === id) void load();
    else if (failureOf(error, response)?.code === "FORBIDDEN") set({ phase: "not-kds" });
  }
}

const tapIgnored = () => performance.now() < tapsIgnoredUntil;

// Sáng ngay dù đang mất mạng. Chưa gửi được thì gửi lại sau mỗi lần tải được
export function noTicketFor(orderId: string) {
  if (tapIgnored() || view.noTicket.includes(orderId)) return;
  keepNoTicket([...view.noTicket, orderId]);
  void sendNoTicket();
}

const MESSAGES: Record<string, string> = {
  ORDER_NOT_CONFIRMED: "Máy bán hàng chưa báo xong đơn này. Chờ thẻ sáng lên rồi bấm.",
  INVALID_TRANSITION: "Đơn này đã hoàn tất hoặc đã hủy, không đổi được nữa.",
};

type Call = (signal: AbortSignal) => Promise<{ data?: { id: string }; error?: unknown; response?: Response }>;

async function act(key: string, call: Call) {
  if (tapIgnored() || view.busy.includes(key)) return;
  set({ busy: [...view.busy, key], error: null });
  const { data, error, response } = await call(AbortSignal.timeout(NO_ANSWER_MS));
  const failure = failureOf(error, response);
  if (failure?.code === "FORBIDDEN") set({ phase: "not-kds" });
  else if (failure) set({ error: MESSAGES[failure.code] ?? `Máy chủ từ chối (${failure.code}).` });
  else if (!data?.id) set({ error: "Chưa lưu được lần bấm vừa rồi. Xem lại thẻ rồi bấm lại." });
  await load();
  set({ busy: view.busy.filter((k) => k !== key) });
}

export const markItem = (id: string, itemId: string, done: boolean) =>
  act(itemId, (signal) => setItemDone({ path: { id, itemId }, body: { done }, signal }));

export const markOrder = (id: string, ready: boolean) =>
  act(id, (signal) => setOrderReady({ path: { id }, body: { ready }, signal }));

// Hub chỉ để biết sớm. Nối không được thì vẫn đúng nhờ hỏi lại mỗi 15 giây (QD-08)
function listen() {
  const connection = new HubConnectionBuilder()
    .withUrl("/hubs/store")
    .withAutomaticReconnect({ nextRetryDelayInMilliseconds: () => OFFLINE_RETRY_MS })
    .build();
  connection.on("changed", ({ topic }: { topic: string }) => {
    if (topic === "orders") void load();
  });
  // Mất tin lúc đứt, và cũng để biết sớm là đang mất mạng
  connection.onreconnecting(() => void load());
  connection.onreconnected(() => void load());
  const connect = () =>
    connection.start().then(load, () => {
      setTimeout(connect, OFFLINE_RETRY_MS);
    });
  void connect();
}

let started = false;
export function start() {
  if (started) return;
  started = true;
  set({ noTicket: JSON.parse(localStorage.getItem(NO_TICKET_KEY) ?? "[]") });
  window.addEventListener("online", () => void load());
  window.addEventListener("offline", () => void load());
  void load();
  listen();
}
