import {
  confirmOrder,
  createOrder,
  logout as endSession,
  getPosState,
  loginWithPin,
  type MenuProduct,
  type OrderRequest,
  type PosState,
} from "../api";
import { failureOf, NO_ANSWER_MS } from "../failure";
import { formatTime } from "../formatTime";
import {
  addLine,
  businessDateAt,
  type Cart,
  type CartLine,
  type Counter,
  changeOf,
  formatCallNumber,
  type LineView,
  MAX_LINES,
  newLine,
  nextCounter,
  toggleModifier,
  totalOf,
  uuidv7,
  viewLine,
} from "./cart";
import { load, type OutboxEntry, save } from "./db";

const OFFLINE_RETRY_MS = 5000;
const CONFIRM_RETRY_MS = 15_000;
// Chạm đúp nút thu tiền: chạm thứ hai rơi xuống ô món vừa hiện ra ở đúng chỗ đó (BH-7a)
const DOUBLE_TAP_MS = 500;

export type View = {
  phase: "loading" | "ready" | "no-answer" | "not-registered" | "not-pos" | "no-storage";
  server: PosState | null;
  online: boolean;
  cart: Cart | null;
  selected: string | null;
  paying: boolean;
  // Đơn thu tiền gần nhất, hiện tiền thối tới khi chạm món kế tiếp
  last: OutboxEntry | null;
  // "unsure": hết giờ chờ mà chưa biết server đã lưu "last" chưa
  saving: "done" | "sending" | "unsure";
  removed: { line: CartLine; index: number } | null;
  error: string | null;
};

let view: View = {
  phase: "loading",
  server: null,
  online: true,
  cart: null,
  selected: null,
  paying: false,
  last: null,
  saving: "done",
  removed: null,
  error: null,
};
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

let counter: Counter | null = null;
let clockOffset = 0;
let tapsIgnoredUntil = 0;

export const cartLines = ({ server, cart }: View): LineView[] =>
  server && cart ? cart.lines.map((line) => viewLine(server.menu, line)) : [];

// Vì sao chưa thu tiền được. null là thu được
export function payBlocker(current: View, lines: LineView[]): string | null {
  const bad = lines.find((l) => l.problem);
  if (bad) return `${bad.item.productName}: ${bad.problem?.toLocaleLowerCase("vi")}`;
  if (!current.online) return "Mất mạng, chưa thu tiền được";
  if (!current.server?.shift) return "Chưa mở ca";
  return lines.length === 0 ? "Chưa có món" : null;
}

const MESSAGES: Record<string, string> = {
  PRICE_CHANGED: "Giá vừa đổi. Báo khách tổng mới rồi thu lại.",
  ITEM_SOLD_OUT: "Có món vừa hết. Bỏ món đó rồi thu lại.",
  ITEM_OPTIONS_INVALID: "Tùy chọn vừa đổi. Chọn lại rồi thu lại.",
  ORDER_CONFLICT: "Số cũ đã có một đơn khác nội dung. Đơn này nhận số mới, xem lại rồi thu.",
  VALIDATION_FAILED: "Món hoặc ghi chú có chỗ không hợp lệ. Xem lại rồi thu lại.",
  SHIFT_CLOSED: "Ca đã đóng. Mở ca mới rồi thu lại.",
  SESSION_REQUIRED: "Hết phiên đăng nhập. Đăng nhập rồi thu lại.",
  FORBIDDEN: "Người đăng nhập đã đổi. Bấm Thu tiền lần nữa để lưu đơn bằng tên người đang đăng nhập.",
  DEVICE_NOT_REGISTERED: "Máy này không còn được đăng ký.",
};

// Các thao tác chạy lần lượt, vì cái nào cũng ghi IndexedDB xong mới đổi màn hình.
// Chạm lúc đơn trước đang gửi thì chờ. Đơn đó không lưu được thì bỏ những lần chạm đang chờ
let queue = Promise.resolve();
let round = 0;
function run(action: () => Promise<void>) {
  const startedIn = round;
  queue = queue.then(async () => {
    if (startedIn !== round) return;
    try {
      await action();
    } catch (error) {
      console.error(error);
      round++;
      set({
        error: "Máy chưa lưu được thao tác vừa rồi. Thử lại.",
        saving: view.saving === "sending" ? "unsure" : view.saving,
      });
    }
  });
}

function nextCallNumber(server: PosState) {
  const today = businessDateAt(Date.now() + clockOffset, server.store);
  const next = nextCounter(today, counter, { businessDate: server.businessDate, last: server.lastCallNumber });
  return { counter: next, callNumber: formatCallNumber(server.device.callLetter, next.last) };
}

function newCart(server: PosState): { cart: Cart; counter: Counter } {
  const next = nextCallNumber(server);
  const businessDate = next.counter.businessDate;
  return { counter: next.counter, cart: { orderId: uuidv7(), callNumber: next.callNumber, businessDate, lines: [] } };
}

export function addProduct(product: MenuProduct) {
  if (performance.now() < tapsIgnoredUntil) return;
  run(async () => {
    const { server } = view;
    if (!server || view.saving !== "done") return;
    // Giỏ trống để qua ngày thì lấy số của ngày mới
    const today = businessDateAt(Date.now() + clockOffset, server.store);
    const reusable = view.cart && (view.cart.lines.length > 0 || view.cart.businessDate === today);
    const base = reusable && view.cart ? { cart: view.cart } : newCart(server);
    const { lines, key } = addLine(base.cart.lines, newLine(server.menu, product, crypto.randomUUID()));
    if (!key) {
      set({ error: `Mỗi đơn tối đa ${MAX_LINES} dòng món.` });
      return;
    }
    // Bỏ hết món rồi chọn món khác vẫn có thể là khách đó, nên chỉ returnHeld hoặc đơn lưu được mới bỏ lời nhắc
    const cart = { ...base.cart, lines, held: view.cart?.held };
    await save({ ...base, cart });
    if ("counter" in base) counter = base.counter;
    set({ cart, selected: key, last: null, error: null });
  });
}

const editLines = (change: (lines: CartLine[]) => CartLine[], also?: () => Partial<View>) =>
  run(async () => {
    if (!view.cart || view.saving !== "done") return;
    const extra = also?.();
    const cart = { ...view.cart, lines: change(view.cart.lines) };
    await save({ cart });
    set({ cart, error: null, ...extra });
  });

export const editLine = (key: string, change: (line: CartLine) => Partial<CartLine>) =>
  editLines((lines) => lines.map((l) => (l.key === key ? { ...l, ...change(l) } : l)));

// Đọc lại lựa chọn lúc chạy, để hai lần chạm nhanh không ghi đè nhau
export const toggleOption = (key: string, groupId: string, modifierId: string) =>
  editLine(key, (line) => {
    const groups = view.server ? viewLine(view.server.menu, line).groups : [];
    return {
      modifierIds: groups.flatMap((g) =>
        g.group.id === groupId ? toggleModifier(g, modifierId) : g.selected.map((m) => m.id),
      ),
    };
  });

// Bớt món cuối là bỏ dòng, cho hoàn tác thay vì hỏi lại
export const decreaseLine = (key: string) =>
  editLines(
    (lines) => lines.flatMap((l) => (l.key !== key ? [l] : l.quantity > 1 ? [{ ...l, quantity: l.quantity - 1 }] : [])),
    () => {
      const index = view.cart?.lines.findIndex((l) => l.key === key) ?? -1;
      const line = view.cart?.lines[index];
      return line?.quantity === 1 ? { removed: { line, index } } : {};
    },
  );

export const undoRemove = () =>
  editLines(
    (lines) =>
      view.removed && lines.length < MAX_LINES ? lines.toSpliced(view.removed.index, 0, view.removed.line) : lines,
    () =>
      view.removed && (view.cart?.lines.length ?? 0) < MAX_LINES
        ? { removed: null, selected: view.removed.line.key }
        : {},
  );

export const returnHeld = () =>
  run(async () => {
    if (!view.cart) return;
    const cart = { ...view.cart, held: undefined };
    await save({ cart });
    set({ cart });
  });

export const selectLine = (key: string) => set({ selected: key });
export const setPaying = (paying: boolean) => set({ paying, error: null });

export function pay(orderId: string, tendered: number) {
  tapsIgnoredUntil = performance.now() + DOUBLE_TAP_MS;
  run(async () => {
    const { cart, server } = view;
    const lines = cartLines(view);
    const total = totalOf(lines);
    // Chạm đúp: giỏ này đã thu rồi
    if (cart?.orderId !== orderId || view.saving !== "done") return;
    if (payBlocker(view, lines) || !server?.shift || !server.currentStaff || tendered < total) return;
    const request: OrderRequest = {
      id: cart.orderId,
      callNumber: cart.callNumber,
      shiftId: server.shift.id,
      staffId: server.currentStaff.id,
      soldAt: new Date(Date.now() + clockOffset).toISOString(),
      soldOffline: false,
      ticketPrinted: false,
      items: lines.map((l) => l.item),
      discountAmount: 0,
      discountStaffId: null,
      total,
      payment: { id: uuidv7(), method: "cash", cashTendered: tendered },
    };
    const entry: OutboxEntry = { step: "sending", request, cart };
    await save({ cart: null, outbox: entry });
    set({ cart: null, selected: null, paying: false, removed: null, error: null });
    await send(entry);
  });
}

export const resend = () =>
  run(async () => {
    if (view.last && view.saving === "unsure") await send(view.last, true);
  });

// "wasUnsure": đơn từng mất phản hồi, nên khách đã đưa tiền và có thể đã nhận tiền thối
async function send(entry: OutboxEntry, wasUnsure = false): Promise<void> {
  set({ last: entry, saving: "sending" });
  const { data, error, response } = await createOrder({
    body: entry.request,
    signal: AbortSignal.timeout(NO_ANSWER_MS),
  });

  if (data?.id === entry.request.id) {
    const saved: OutboxEntry = { ...entry, step: "confirming" };
    await save({ outbox: saved });
    set({ last: saved, saving: "done", online: true });
    void confirm(entry.request.id);
    return;
  }

  const failure = failureOf(error, response);
  if (!failure) {
    round++;
    set({ saving: "unsure" });
    lostConnection();
    return;
  }

  // BH-7e: chưa đơn nào được lưu, nên đổi số rồi gửi lại ngay
  if (failure.code === "CALL_NUMBER_TAKEN" && failure.nextCallNumber) {
    const { businessDate } = view.server ? nextCallNumber(view.server).counter : entry.cart;
    const local = counter?.businessDate === businessDate ? counter.last + 1 : 0;
    const last = Math.max(Number(failure.nextCallNumber.slice(1)), local);
    const callNumber = formatCallNumber(failure.nextCallNumber.slice(0, 1), last);
    const renumbered = {
      ...entry,
      cart: { ...entry.cart, callNumber },
      request: { ...entry.request, callNumber },
    };
    await save({ outbox: renumbered, counter: { businessDate, last } });
    counter = { businessDate, last };
    return send(renumbered, wasUnsure);
  }

  // Hết phiên hay mất đăng ký thì server chưa xem tới đơn, nên vẫn chưa rõ đã lưu chưa. Đăng nhập lại rồi tự gửi
  if (wasUnsure && response?.status === 401) {
    round++;
    resumed = false;
    set({ saving: "unsure" });
    await refresh();
    return;
  }

  // Lỗi rõ ràng: đơn chưa được lưu, đưa lại giỏ để sửa
  round++;
  const { total, payment } = entry.request;
  const tendered = payment.cashTendered ?? total;
  const held = wasUnsure ? { tendered, change: changeOf(total, tendered) } : entry.cart.held;
  let cart: Cart = { ...entry.cart, held };
  if (failure.code === "ORDER_CONFLICT" && view.server) {
    const fresh = newCart(view.server);
    cart = { ...fresh.cart, lines: entry.cart.lines, held };
    counter = fresh.counter;
  }
  await save({ cart, sent: entry.request.id, counter: counter ?? undefined });
  const reason = MESSAGES[failure.code] ?? `Máy chủ từ chối đơn (${failure.code}).`;
  set({ cart, selected: null, last: null, saving: "done", error: `Đơn chưa được lưu. ${reason}` });
  await refresh();
}

// QD-30. Mất lời xác nhận thì gửi lại, lỗi rõ ràng thì thôi vì đơn đã nằm trên server
async function confirm(id: string) {
  const { data, error, response } = await confirmOrder({ path: { id }, signal: AbortSignal.timeout(NO_ANSWER_MS) });
  const failure = failureOf(error, response);
  const givenUp = failure && response?.status !== 401 && response?.status !== 429;
  if (data?.id === id || givenUp) await save({ sent: id }).catch(console.error);
  else setTimeout(() => void confirm(id), CONFIRM_RETRY_MS);
}

let retry: ReturnType<typeof setTimeout> | undefined;
function lostConnection() {
  set({ online: false });
  clearTimeout(retry);
  retry = setTimeout(() => void refresh(), OFFLINE_RETRY_MS);
}

// Trả lời báo lỗi, null là đã vào
export async function login(staffId: string, pin: string): Promise<string | null> {
  const { error, response } = await loginWithPin({
    body: { staffId, pin },
    signal: AbortSignal.timeout(NO_ANSWER_MS),
  });
  if (response?.ok) {
    await refresh();
    return null;
  }
  const failure = failureOf(error, response);
  if (failure?.code === "LOGIN_FAILED") return `Sai PIN, còn ${failure.attemptsLeft} lần thử.`;
  if (failure?.code === "LOGIN_LOCKED" && failure.lockedUntil && view.server)
    return `Sai quá nhiều lần. Thử lại sau ${formatTime(failure.lockedUntil, view.server.store.timezone)}.`;
  // Máy vừa bị thu hồi, hoặc danh sách người vừa đổi
  if (failure) {
    await refresh();
    return "Không đăng nhập được. Chạm lại tên rồi thử lại.";
  }
  return "Không liên lạc được với máy chủ. Thử lại.";
}

// Giỏ đang bán giữ nguyên cho người kế tiếp
export const logout = () =>
  run(async () => {
    if (view.saving !== "done") return;
    const { response } = await endSession({ signal: AbortSignal.timeout(NO_ANSWER_MS) });
    if (response?.ok) set({ paying: false });
    await refresh();
  });

let resumed = false;
export async function refresh() {
  const { data, error, response } = await getPosState({ signal: AbortSignal.timeout(NO_ANSWER_MS) });
  if (data?.serverTime) {
    clearTimeout(retry);
    clockOffset = Date.parse(data.serverTime) - Date.now();
    set({ server: data, online: true, phase: "ready" });
    // Trang vừa mở hoặc vừa đăng nhập lại mà có đơn gửi dở: gửi lại đúng đơn đó
    if (!resumed && data.currentStaff) {
      resumed = true;
      resend();
    }
    return;
  }
  const failure = failureOf(error, response);
  if (failure) set({ phase: response?.status === 403 ? "not-pos" : "not-registered" });
  else {
    if (!view.server) set({ phase: "no-answer" });
    lostConnection();
  }
}

let started = false;
export async function start() {
  if (started) return;
  started = true;
  void navigator.storage.persist();
  window.addEventListener("online", () => void refresh());
  window.addEventListener("offline", () => void refresh());
  try {
    const stored = await load();
    counter = stored.counter;
    // Đơn đang gửi dở: hiện ngay, dù chưa tải được menu
    const unsure = stored.outbox.find((e) => e.step === "sending") ?? null;
    set({ cart: stored.cart, last: unsure, saving: unsure ? "unsure" : "done" });
    for (const entry of stored.outbox) if (entry.step === "confirming") void confirm(entry.request.id);
  } catch (error) {
    console.error(error);
    set({ phase: "no-storage" });
    return;
  }
  await refresh();
}
