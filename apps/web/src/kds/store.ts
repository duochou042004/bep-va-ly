import { load, start as startOrders } from "../activeOrders";
import { type ActiveOrders, confirmOrder, setItemDone, setOrderReady } from "../api";
import { type Failure, failureOf, NO_ANSWER_MS } from "../failure";
import { cardsMoved } from "./cards";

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

let tapsIgnoredUntil = 0;

function loaded(data: ActiveOrders) {
  if (view.data && cardsMoved(view.data.orders, data.orders)) tapsIgnoredUntil = performance.now() + DOUBLE_TAP_MS;
  // Máy không phải KDS vẫn đọc được đơn, nên tải được không xóa lời báo đó
  set({ data, online: true, phase: view.phase === "not-kds" ? "not-kds" : "ready" });
  // Server đã ghi nhận, hoặc đơn đã rời KDS
  const waiting = new Set(data.orders.filter((o) => !o.confirmedAt).map((o) => o.id));
  if (view.noTicket.some((id) => !waiting.has(id))) keepNoTicket(view.noTicket.filter((id) => waiting.has(id)));
  void sendNoTicket();
}

function failed(failure: Failure | null) {
  if (failure) set({ phase: "not-registered" });
  else set({ online: false, phase: view.data ? view.phase : "no-answer" });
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

let started = false;
export function start() {
  if (started) return;
  started = true;
  set({ noTicket: JSON.parse(localStorage.getItem(NO_TICKET_KEY) ?? "[]") });
  startOrders({ loaded, failed });
}
