import type { CartItem, Menu, MenuModifier, MenuModifierGroup, MenuProduct, MenuVariant, PosState } from "../api";

// Giỏ chỉ giữ mã, tên và giá luôn lấy từ menu. "name" để còn hiện được khi món đã bị ẩn khỏi menu
export type CartLine = {
  key: string;
  productId: string;
  variantId: string;
  name: string;
  modifierIds: string[];
  quantity: number;
  note: string;
};
export type Cart = {
  orderId: string;
  callNumber: string;
  businessDate: string;
  lines: CartLine[];
  // Tiền khách đã đưa cho đơn từng "chưa rõ" rồi bị từ chối, để không thu hai lần
  held?: { tendered: number; change: number };
};
export type Counter = { businessDate: string; last: number };

export type OptionGroup = { group: MenuModifierGroup; selected: MenuModifier[] };
export type LineView = {
  line: CartLine;
  product?: MenuProduct;
  groups: OptionGroup[];
  item: CartItem;
  amount: number;
  // Tùy chọn khác mặc định, chỉ những thứ này hiện trên dòng đơn
  extras: string[];
  problem: string | null;
};

export const MAX_LINES = 100;
export const MAX_QUANTITY = 99;

export const formatMoney = (amount: number) => `${new Intl.NumberFormat("vi-VN").format(amount)} đ`;

export const optionGroups = (menu: Menu, product: MenuProduct | undefined, modifierIds: string[]): OptionGroup[] =>
  (product?.modifierGroupIds ?? []).flatMap((id) => {
    const group = menu.modifierGroups.find((g) => g.id === id);
    return group ? [{ group, selected: group.modifiers.filter((m) => modifierIds.includes(m.id)) }] : [];
  });

export function newLine(menu: Menu, product: MenuProduct, key: string): CartLine {
  const variant = product.variants.find((v) => v.isDefault) ?? (product.variants[0] as MenuVariant);
  const modifierIds = optionGroups(menu, product, []).flatMap(({ group }) =>
    group.modifiers.filter((m) => m.isDefault).map((m) => m.id),
  );
  return { key, productId: product.id, variantId: variant.id, name: product.name, modifierIds, quantity: 1, note: "" };
}

const sameChoice = (a: CartLine, b: CartLine) =>
  a.variantId === b.variantId && a.note === b.note && `${[...a.modifierIds].sort()}` === `${[...b.modifierIds].sort()}`;

// Chạm lại món đang có y hệt trong giỏ thì tăng số lượng
export function addLine(lines: CartLine[], added: CartLine): { lines: CartLine[]; key: string } {
  const same = lines.find((l) => sameChoice(l, added) && l.quantity < MAX_QUANTITY);
  if (same) return { lines: lines.map((l) => (l === same ? { ...l, quantity: l.quantity + 1 } : l)), key: same.key };
  return lines.length < MAX_LINES ? { lines: [...lines, added], key: added.key } : { lines, key: "" };
}

// Nhóm bắt buộc chọn một thì luôn còn một. Đã đủ số tối đa thì không thêm (BH-1)
export function toggleModifier({ group, selected }: OptionGroup, id: string): string[] {
  const ids = selected.map((m) => m.id);
  if (ids.includes(id)) return group.maxSelect === 1 && group.minSelect === 1 ? ids : ids.filter((i) => i !== id);
  if (group.maxSelect === 1) return [id];
  return ids.length < group.maxSelect ? [...ids, id] : ids;
}

export function viewLine(menu: Menu, line: CartLine): LineView {
  const product = menu.categories.flatMap((c) => c.products).find((p) => p.id === line.productId);
  const variant = product?.variants.find((v) => v.id === line.variantId);
  const groups = optionGroups(menu, product, line.modifierIds);
  const chosen = groups.flatMap(({ group, selected }) => selected.map((m) => ({ group, modifier: m })));
  const basePrice = variant?.price ?? 0;

  let problem: string | null = null;
  const missing = groups.find(({ group, selected }) => selected.length < group.minSelect);
  if (!product) problem = "Không còn bán";
  else if (product.soldOut) problem = "Tạm hết";
  else if (!variant) problem = "Size này không còn, chọn lại";
  else if (missing) problem = `Chưa chọn ${missing.group.name}`;
  // Quán vừa ẩn tùy chọn khách đã gọi, hoặc giảm số được chọn: phải hỏi lại khách, không tự bỏ
  else if (chosen.length < line.modifierIds.length || groups.some((g) => g.selected.length > g.group.maxSelect))
    problem = "Tùy chọn vừa đổi, chọn lại";

  return {
    line,
    product,
    groups,
    item: {
      variantId: line.variantId,
      productName: product?.name ?? line.name,
      variantName: variant?.name ?? "",
      basePrice,
      quantity: line.quantity,
      note: line.note,
      modifiers: chosen.map(({ group, modifier: m }) => ({
        modifierId: m.id,
        groupName: group.name,
        name: m.name,
        priceDelta: m.priceDelta,
        isDefault: m.isDefault,
      })),
    },
    amount: (basePrice + chosen.reduce((sum, { modifier }) => sum + modifier.priceDelta, 0)) * line.quantity,
    extras: chosen.filter(({ modifier }) => !modifier.isDefault).map(({ modifier }) => modifier.name),
    problem,
  };
}

export const totalOf = (lines: LineView[]) => lines.reduce((sum, l) => sum + l.amount, 0);

// Các mức tiền khách hay đưa, lớn hơn tổng tiền
export function tenderSuggestions(total: number): number[] {
  const amounts = [50_000, 100_000, 200_000, 500_000].map((note) => Math.ceil(total / note) * note);
  if (total < 20_000) amounts.unshift(20_000);
  return [...new Set(amounts)].filter((a) => a > total).sort((a, b) => a - b);
}

export const changeOf = (total: number, tendered: number) => tendered - total;

// Cùng công thức với Store.BusinessDateAt ở server
export function businessDateAt(
  time: number,
  { timezone, dayCutoff }: Pick<PosState["store"], "timezone" | "dayCutoff">,
) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  }).formatToParts(time);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const [hours, minutes] = dayCutoff.split(":").map(Number) as [number, number];
  const shifted = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour") - hours,
    part("minute") - minutes,
  );
  return new Date(shifted).toISOString().slice(0, 10);
}

// Số kế tiếp trong ngày, lấy số lớn hơn giữa máy này và server. Sau A99 là A100
export function nextCounter(today: string, counter: Counter | null, server: Counter): Counter {
  const lastOf = (c: Counter | null) => (c?.businessDate === today ? c.last : 0);
  return { businessDate: today, last: Math.max(lastOf(counter), lastOf(server)) + 1 };
}

export const formatCallNumber = (letter: string, n: number) => `${letter}${String(n).padStart(2, "0")}`;

// Mã theo thời gian (RFC 9562), để đơn mới nằm cạnh nhau trong chỉ mục của database
export function uuidv7(time = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  new DataView(bytes.buffer).setUint16(0, Math.floor(time / 2 ** 32));
  new DataView(bytes.buffer).setUint32(2, time % 2 ** 32);
  bytes[6] = ((bytes[6] as number) & 0x0f) | 0x70;
  bytes[8] = ((bytes[8] as number) & 0x3f) | 0x80;
  return bytes.toHex().replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
}
