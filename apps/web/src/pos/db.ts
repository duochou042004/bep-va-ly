import type { OrderRequest } from "../api";
import type { Cart, Counter } from "./cart";

// "cart" là giỏ lúc thu tiền, để đưa lại khi server báo lỗi. Các bước ở docs/kien-truc.md, hai bước đầu làm ở T-003
export type OutboxEntry = { step: "sending" | "confirming"; request: OrderRequest; cart: Cart };
export type Changes = { cart?: Cart | null; counter?: Counter; outbox?: OutboxEntry; sent?: string };

let opened: Promise<IDBDatabase> | undefined;

function open() {
  opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("bvl-pos", 1);
    request.onupgradeneeded = () => {
      for (const store of ["cart", "counter", "outbox"]) request.result.createObjectStore(store);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opened;
}

const finished = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });

export async function load() {
  const transaction = (await open()).transaction(["cart", "counter", "outbox"]);
  const cart = transaction.objectStore("cart").get(0);
  const counter = transaction.objectStore("counter").get(0);
  const outbox = transaction.objectStore("outbox").getAll();
  await finished(transaction);
  return {
    cart: (cart.result ?? null) as Cart | null,
    counter: (counter.result ?? null) as Counter | null,
    outbox: outbox.result as OutboxEntry[],
  };
}

// Mọi thay đổi trong một lần gọi cùng vào hoặc cùng không. "strict" vì đây là đơn đã thu tiền
export async function save({ cart, counter, outbox, sent }: Changes) {
  const transaction = (await open()).transaction(["cart", "counter", "outbox"], "readwrite", { durability: "strict" });
  if (cart) transaction.objectStore("cart").put(cart, 0);
  if (cart === null) transaction.objectStore("cart").delete(0);
  if (counter) transaction.objectStore("counter").put(counter, 0);
  if (outbox) transaction.objectStore("outbox").put(outbox, outbox.request.id);
  if (sent) transaction.objectStore("outbox").delete(sent);
  await finished(transaction);
}
