import assert from "node:assert/strict";
import { test } from "node:test";
import type { ActiveOrder } from "../api";
import { cardState, cardsMoved, justReady, waitedMinutes } from "./cards.ts";

const at = (seconds: number) => new Date(Date.UTC(2027, 0, 5) + seconds * 1000).toISOString();
const order = (id: string, changes: Partial<ActiveOrder> = {}): ActiveOrder => ({
  id,
  callNumber: "A01",
  status: "in_progress",
  soldAt: at(0),
  createdAt: at(0),
  confirmedAt: null,
  readyAt: null,
  items: [],
  ...changes,
});

test("thẻ mờ tới 10 giây sau khi lưu, rồi thành KIỂM PHIẾU (QD-30)", () => {
  // Giờ bán không ảnh hưởng, chỉ tính từ lúc server lưu
  const a = order("a", { soldAt: at(-600) });
  assert.equal(cardState(a, Date.parse(at(9.9)), []), "waiting");
  assert.equal(cardState(a, Date.parse(at(10)), []), "check");
  assert.equal(cardState(a, Date.parse(at(0)), ["a"]), "go");
  assert.equal(cardState(a, Date.parse(at(60)), ["b"]), "check");
  assert.equal(cardState(order("a", { confirmedAt: at(1) }), Date.parse(at(60)), []), "go");
});

test("số phút đã chờ tính từ giờ bán, không âm", () => {
  assert.equal(waitedMinutes(order("a"), Date.parse(at(119))), 1);
  assert.equal(waitedMinutes(order("a"), Date.parse(at(120))), 2);
  assert.equal(waitedMinutes(order("a"), Date.parse(at(-5))), 0);
});

test("đơn vừa xong gần nhất đứng đầu", () => {
  const ready = (id: string, seconds: number) => order(id, { status: "ready", readyAt: at(seconds) });
  const orders = [ready("a", 5), order("b"), ready("c", 9), ready("d", 7)];
  assert.deepEqual(
    justReady(orders, 2).map((o) => o.id),
    ["c", "d"],
  );
});

test("chỉ thêm đơn ở cuối thì không thẻ nào đổi chỗ", () => {
  const [a, b, c] = [order("a"), order("b"), order("c")];
  const doneA = order("a", { status: "ready", readyAt: at(1) });
  assert.equal(cardsMoved([a, b], [a, b, c]), false);
  assert.equal(cardsMoved([doneA, b], [doneA, b, c]), false);
  assert.equal(cardsMoved([a, b], [doneA, b]), true);
  assert.equal(cardsMoved([doneA, b], [a, b]), true);
  assert.equal(cardsMoved([a, b], [a]), true);
});
