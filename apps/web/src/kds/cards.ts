import type { ActiveOrder } from "../api";

// POS chờ phản hồi 3 giây rồi in phiếu, nên quá mốc này thì phiếu đã ra (QD-30)
const TICKET_OUT_MS = 10_000;

// "waiting": thẻ mờ. "check": khung KIỂM PHIẾU. "go": được pha theo KDS
export type CardState = "waiting" | "check" | "go";

// "now" là giờ server. "noTicket" là các đơn quầy pha đã bấm "Không có phiếu"
export function cardState(order: ActiveOrder, now: number, noTicket: string[]): CardState {
  if (order.confirmedAt || noTicket.includes(order.id)) return "go";
  return now - Date.parse(order.createdAt) < TICKET_OUT_MS ? "waiting" : "check";
}

export const waitedMinutes = (order: ActiveOrder, now: number) =>
  Math.max(0, Math.floor((now - Date.parse(order.soldAt)) / 60_000));

export const inProgress = (orders: ActiveOrder[]) => orders.filter((o) => o.status === "in_progress");

// Đơn vừa xong gần nhất đứng đầu
export const justReady = (orders: ActiveOrder[], count: number) =>
  orders
    .filter((o) => o.status === "ready")
    .sort((a, b) => Date.parse(b.readyAt ?? "") - Date.parse(a.readyAt ?? ""))
    .slice(0, count);

// Thêm thẻ ở cuối thì các thẻ cũ đứng yên. Còn lại là có thẻ đổi chỗ
export const cardsMoved = (before: ActiveOrder[], after: ActiveOrder[]) => {
  const next = inProgress(after);
  return inProgress(before).some((order, index) => next[index]?.id !== order.id);
};
