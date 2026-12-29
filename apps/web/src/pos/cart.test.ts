import assert from "node:assert/strict";
import { test } from "node:test";
import type { Menu, MenuProduct } from "../api";
import * as cart from "./cart.ts";

const modifier = (id: string, priceDelta = 0, isDefault = false) => ({ id, name: `Tên ${id}`, priceDelta, isDefault });
const variant = (id: string, price: number, isDefault = true) => ({ id, name: id, price, isDefault });
const coffee: MenuProduct = {
  id: "coffee",
  name: "Cà phê",
  soldOut: false,
  variants: [variant("L", 35_000, false), variant("M", 29_000)],
  modifierGroupIds: ["sugar", "topping"],
};
const cake: MenuProduct = {
  id: "cake",
  name: "Bánh",
  soldOut: false,
  variants: [variant("", 32_000)],
  modifierGroupIds: ["heat"],
};
const menu: Menu = {
  categories: [{ id: "all", name: "Tất cả", products: [coffee, cake] }],
  modifierGroups: [
    { id: "heat", name: "Làm nóng", minSelect: 1, maxSelect: 1, modifiers: [modifier("hot"), modifier("cold")] },
    {
      id: "sugar",
      name: "Đường",
      minSelect: 1,
      maxSelect: 1,
      modifiers: [modifier("less"), modifier("normal", 0, true)],
    },
    {
      id: "topping",
      name: "Topping",
      minSelect: 0,
      maxSelect: 2,
      modifiers: [modifier("pearl", 5000), modifier("jelly", 5000), modifier("cream", 10_000)],
    },
  ],
};
const line = (product: MenuProduct, change: Partial<cart.CartLine> = {}) => ({
  ...cart.newLine(menu, product, "k"),
  ...change,
});
const toggle = (product: MenuProduct, index: number, chosen: string[], id: string) =>
  cart.toggleModifier(cart.optionGroups(menu, product, chosen)[index] as cart.OptionGroup, id);

test("món mới có size và tùy chọn mặc định, dòng đơn không ghi thứ mặc định", () => {
  const view = cart.viewLine(menu, line(coffee));
  assert.deepEqual([view.item.variantName, view.item.basePrice, view.extras, view.problem], ["M", 29_000, [], null]);
  assert.deepEqual(
    view.item.modifiers.map((m) => [m.groupName, m.name, m.isDefault]),
    [["Đường", "Tên normal", true]],
  );
});

test("tổng tiền gồm size, phụ thu và số lượng", () => {
  const lines = [
    line(coffee, { variantId: "L", modifierIds: ["less", "pearl", "cream"], quantity: 3 }),
    line(cake, { modifierIds: ["hot"] }),
  ].map((l) => cart.viewLine(menu, l));
  assert.deepEqual(lines[0]?.extras, ["Tên less", "Tên pearl", "Tên cream"]);
  assert.equal(cart.totalOf(lines), 3 * 50_000 + 32_000);
});

test("nhóm bắt buộc chưa chọn, món hết, món hay tùy chọn đã ẩn đều là vấn đề", () => {
  const problem = (l: cart.CartLine, m = menu) => cart.viewLine(m, l).problem;
  const withProducts = (...products: MenuProduct[]) => ({ ...menu, categories: [{ id: "all", name: "", products }] });
  assert.equal(problem(line(cake)), "Chưa chọn Làm nóng");
  assert.equal(problem(line(cake, { modifierIds: ["cold"] })), null);
  assert.equal(problem(line(coffee), withProducts({ ...coffee, soldOut: true })), "Tạm hết");
  assert.equal(problem(line(coffee), withProducts(cake)), "Không còn bán");
  assert.equal(problem(line(coffee, { variantId: "XL" })), "Size này không còn, chọn lại");
  assert.equal(problem(line(coffee, { modifierIds: ["normal", "đã ẩn"] })), "Tùy chọn vừa đổi, chọn lại");
  assert.equal(
    problem(line(coffee, { modifierIds: ["normal", "pearl", "jelly", "cream"] })),
    "Tùy chọn vừa đổi, chọn lại",
  );
});

test("chọn một thì đổi, không bỏ trống được. Chọn nhiều thì không vượt số tối đa", () => {
  assert.deepEqual(toggle(coffee, 0, ["normal"], "less"), ["less"]);
  assert.deepEqual(toggle(coffee, 0, ["normal"], "normal"), ["normal"]);
  assert.deepEqual(toggle(coffee, 1, ["pearl"], "jelly"), ["pearl", "jelly"]);
  assert.deepEqual(toggle(coffee, 1, ["pearl", "jelly"], "cream"), ["pearl", "jelly"]);
  assert.deepEqual(toggle(coffee, 1, ["pearl", "jelly"], "pearl"), ["jelly"]);
});

test("chạm lại món y hệt thì tăng số lượng, khác tùy chọn hay ghi chú thì thêm dòng", () => {
  const add = (first: cart.CartLine) => cart.addLine([first], { ...line(coffee), key: "mới" });
  assert.deepEqual(add(line(coffee)), { lines: [line(coffee, { quantity: 2 })], key: "k" });
  for (const other of [
    line(coffee, { modifierIds: ["less"] }),
    line(coffee, { note: "x" }),
    line(coffee, { variantId: "L" }),
  ])
    assert.equal(add(other).lines.length, 2);
  assert.equal(add(line(coffee, { quantity: cart.MAX_QUANTITY })).lines.length, 2);
  const full = Array.from({ length: cart.MAX_LINES }, () => line(cake));
  assert.equal(cart.addLine(full, line(coffee)).lines.length, cart.MAX_LINES);
});

test("tiền thối và các mức tiền khách hay đưa", () => {
  assert.equal(cart.changeOf(61_000, 100_000), 39_000);
  assert.equal(cart.changeOf(61_000, 61_000), 0);
  assert.deepEqual(cart.tenderSuggestions(15_000), [20_000, 50_000, 100_000, 200_000, 500_000]);
  assert.deepEqual(cart.tenderSuggestions(61_000), [100_000, 200_000, 500_000]);
  assert.deepEqual(cart.tenderSuggestions(100_000), [200_000, 500_000]);
  assert.deepEqual(cart.tenderSuggestions(620_000), [650_000, 700_000, 800_000, 1_000_000]);
});

test("số gọi: sau A99 là A100, sang ngày mới về A01, lấy số lớn hơn giữa máy và server", () => {
  const day = "2027-01-05";
  const next = (local: cart.Counter | null, server: cart.Counter) => {
    const counter = cart.nextCounter(day, local, server);
    assert.equal(counter.businessDate, day);
    return cart.formatCallNumber("A", counter.last);
  };
  const at = (last: number, businessDate = day) => ({ businessDate, last });
  assert.equal(next(null, at(0)), "A01");
  assert.equal(next(at(98), at(0)), "A99");
  assert.equal(next(at(99), at(0)), "A100");
  assert.equal(next(at(7), at(12)), "A13");
  assert.equal(next(at(12), at(7)), "A13");
  assert.equal(next(at(57, "2027-01-04"), at(57, "2027-01-04")), "A01");
});

test("ngày kinh doanh đổi lúc 04:00 giờ của quán", () => {
  const store = { timezone: "Asia/Ho_Chi_Minh", dayCutoff: "04:00" };
  assert.equal(cart.businessDateAt(Date.parse("2027-01-01T03:59:59+07:00"), store), "2026-12-31");
  assert.equal(cart.businessDateAt(Date.parse("2027-01-01T04:00:00+07:00"), store), "2027-01-01");
});

test("mã đơn là UUID v7 theo thời gian", () => {
  const id = cart.uuidv7(Date.parse("2027-01-05T00:00:00Z"));
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(Number.parseInt(id.replace("-", "").slice(0, 12), 16), Date.parse("2027-01-05T00:00:00Z"));
  assert.notEqual(cart.uuidv7(), cart.uuidv7());
});
