import { type APIRequestContext, type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { useCounter, useDevice } from "./devices.ts";

// Phần test dùng. Không lấy kiểu từ apps/web/src/api, vì thư mục đó chưa có lúc CI kiểm tra kiểu
type ActiveOrders = { orders: { id: string; status: string; confirmedAt: string | null }[] };
type Modifier = { id: string; name: string; priceDelta: number; isDefault: boolean };
type PosState = {
  lastCallNumber: number;
  shift: { id: string };
  currentStaff: { id: string };
  menu: {
    categories: {
      products: {
        name: string;
        variants: { id: string; name: string; price: number; isDefault: boolean }[];
        modifierGroupIds: string[];
      }[];
    }[];
    modifierGroups: { id: string; name: string; modifiers: Modifier[] }[];
  };
};

const LONG_NAME = "Trà sữa ô long nướng kem trứng muối, trân châu đường đen nhỏ";
const LONG_NOTE = "Khách dị ứng sữa bò, rửa kỹ bình trước khi pha. ".repeat(5).slice(0, 200);
const ACTIVE = "**/api/orders/active";
const CONFIRMATION = "**/confirmation";

// Quầy B, để không tranh số gọi với pos.spec.ts chạy cùng lúc ở quầy A
let pos: APIRequestContext;

const card = (page: Page, callNumber: string) => page.getByRole("listitem", { name: `Đơn ${callNumber}`, exact: true });
const itemIn = (page: Page, callNumber: string, name: RegExp) => card(page, callNumber).getByRole("button", { name });
const finish = (page: Page, callNumber: string) => card(page, callNumber).getByRole("button", { name: "Xong đơn" });
const undo = (page: Page, callNumber: string) => page.getByRole("button", { name: `${callNumber} Hoàn tác` });

const openKds = async (page: Page) => {
  await page.goto("/kds");
  await expect(page.getByRole("status")).toHaveText(/đơn đang làm$/);
};

// Đơn của pos.spec.ts chạy cùng lúc làm thẻ xê dịch. Test đo vị trí thì chỉ giữ đơn của quầy B
const onlyCounterB = (page: Page) =>
  page.route(ACTIVE, async (route) => {
    const response = await route.fetch();
    const active = await response.json();
    const orders = active.orders.filter((o: { callNumber: string }) => o.callNumber.startsWith("B"));
    await route.fulfill({ response, json: { ...active, orders } });
  });

// Bán thẳng qua API, mỗi tên món một dòng với tùy chọn mặc định
async function sell(names: string[], { confirm = true, note = "" } = {}) {
  const state: PosState = await (await pos.get("/api/pos/state")).json();
  const { categories, modifierGroups } = state.menu;
  const items = names.map((name) => {
    const product = categories.flatMap((c) => c.products).find((p) => p.name === name);
    const variant = product?.variants.find((v) => v.isDefault);
    if (!product || !variant) throw new Error(`Không có món ${name}`);
    return {
      variantId: variant.id,
      productName: name,
      variantName: variant.name,
      basePrice: variant.price,
      quantity: 1,
      note,
      modifiers: modifierGroups
        .filter((g) => product.modifierGroupIds.includes(g.id))
        .flatMap((g) =>
          g.modifiers
            .filter((m) => m.isDefault)
            .map((m) => ({
              modifierId: m.id,
              groupName: g.name,
              name: m.name,
              priceDelta: m.priceDelta,
              isDefault: true,
            })),
        ),
    };
  });
  const total = items.reduce((sum, i) => sum + i.basePrice, 0);
  const order = {
    id: crypto.randomUUID(),
    callNumber: `B${String(state.lastCallNumber + 1).padStart(2, "0")}`,
    shiftId: state.shift.id,
    staffId: state.currentStaff.id,
    soldAt: new Date().toISOString(),
    soldOffline: false,
    ticketPrinted: false,
    items,
    discountAmount: 0,
    discountStaffId: null,
    total,
    payment: { id: crypto.randomUUID(), method: "cash", cashTendered: total },
  };
  const created = await pos.post("/api/orders", { data: order });
  expect(created.status(), await created.text()).toBe(201);
  if (confirm) expect((await pos.put(`/api/orders/${order.id}/confirmation`)).status()).toBe(200);
  return order;
}

const newPage = async (browser: Browser, device: "dev-pos-b" | "dev-kds" | "dev-display") => {
  const context = await browser.newContext();
  await (device === "dev-pos-b" ? useCounter(context, device) : useDevice(context, device));
  return context.newPage();
};

let counterB: BrowserContext;
test.beforeAll(async ({ browser, baseURL }) => {
  counterB = await browser.newContext({ baseURL });
  await useCounter(counterB, "dev-pos-b");
  pos = counterB.request;
});
test.afterAll(() => counterB.close());
// Trang còn tự tải lại lúc test vừa xong
test.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

// Lượt trước để lại đơn trong bvl_e2e. Làm xong hết để thẻ của test nằm trong màn hình
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await useDevice(page.context(), "dev-kds");
  const { orders }: ActiveOrders = await (await page.request.get("/api/orders/active")).json();
  for (const { id } of orders.filter((o) => o.status === "in_progress")) {
    await page.request.put(`/api/orders/${id}/confirmation`);
    await page.request.put(`/api/orders/${id}/ready`, { data: { ready: true } });
  }
});

test("đơn bán ở quầy hiện trên KDS trong 2 giây và pha được ngay (KD-1)", async ({ page, browser }) => {
  await openKds(page);
  const counter = await newPage(browser, "dev-pos-b");
  await counter.goto("/pos");
  await counter.getByRole("button", { name: /^Cà phê sữa đá/ }).click();
  await counter.getByRole("button", { name: "Ít đường" }).click();
  await counter.getByLabel("Ghi chú").fill("để riêng đá");
  await expect(counter.locator(".slip")).toContainText("để riêng đá");
  const callNumber = (await counter.locator(".slip h2 strong").textContent()) ?? "";
  await counter.locator(".slip").getByRole("button", { name: "Thu tiền" }).click();

  const paid = Date.now();
  await counter.getByRole("button", { name: "Đủ tiền" }).click();
  await expect(finish(page, callNumber)).toBeEnabled({ timeout: 2000 });
  const elapsed = Date.now() - paid;

  expect(elapsed).toBeLessThan(2000);
  test.info().annotations.push({ type: "Từ lúc thu tiền tới lúc pha được", description: `${elapsed} ms` });
  console.log(`KD-1: ${elapsed} ms`);
  const button = itemIn(page, callNumber, /Cà phê sữa đá M/);
  await expect(button).toContainText("Ít đường");
  await expect(button).toContainText("để riêng đá");
  await expect(card(page, callNumber)).toContainText("0 phút");
  await counter.context().close();
});

test("bấm xong từng món, món cuối thì đơn rời màn hình, hoàn tác được, KDS kia thấy ngay (KD-3)", async ({
  page,
  browser,
}) => {
  const { callNumber } = await sell(["Cà phê sữa đá", "Bạc xỉu"]);
  await openKds(page);
  const other = await newPage(browser, "dev-kds");
  await openKds(other);

  await itemIn(page, callNumber, /Cà phê sữa đá/).click();
  await expect(itemIn(page, callNumber, /Cà phê sữa đá/)).toHaveAttribute("aria-pressed", "true");
  await expect(itemIn(other, callNumber, /Cà phê sữa đá/)).toHaveAttribute("aria-pressed", "true", { timeout: 2000 });
  await itemIn(page, callNumber, /Cà phê sữa đá/).click();
  await expect(itemIn(page, callNumber, /Cà phê sữa đá/)).toHaveAttribute("aria-pressed", "false");
  await itemIn(page, callNumber, /Cà phê sữa đá/).click();
  await expect(itemIn(page, callNumber, /Cà phê sữa đá/)).toHaveAttribute("aria-pressed", "true");
  await itemIn(page, callNumber, /Bạc xỉu/).click();
  await expect(card(page, callNumber)).toBeHidden();
  await expect(card(other, callNumber)).toBeHidden({ timeout: 2000 });

  await page.waitForTimeout(500);
  await undo(page, callNumber).click();
  await expect(itemIn(page, callNumber, /Cà phê sữa đá/)).toHaveAttribute("aria-pressed", "true");
  await expect(itemIn(page, callNumber, /Bạc xỉu/)).toHaveAttribute("aria-pressed", "false");
  await expect(card(other, callNumber)).toBeVisible({ timeout: 2000 });
  await other.context().close();
});

// Ở file này vì phải bấm trên KDS, và beforeEach của file này làm xong mọi đơn
test("màn hình gọi số khớp KDS trong 2 giây, cả lúc hoàn tác (GS-1)", async ({ page, browser }) => {
  await onlyCounterB(page);
  await openKds(page);
  const tv = await newPage(browser, "dev-display");
  // Quá năm đơn thì TV bỏ hình món
  await onlyCounterB(tv);
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await tv.goto("/display");
  await expect(tv.getByRole("main")).toHaveAttribute("aria-busy", "false");
  const making = tv.getByRole("region", { name: "Đang làm" });
  const ready = tv.getByRole("region", { name: "Mời lấy" });
  const within = { timeout: 2000 };

  const { callNumber } = await sell(["Cà phê đen"]);
  await expect(making.getByText(callNumber, { exact: true })).toBeVisible(within);
  await finish(page, callNumber).click();
  await expect(ready.getByText(callNumber, { exact: true })).toBeVisible(within);
  await expect(making.getByText(callNumber, { exact: true })).toBeHidden();
  await page.waitForTimeout(500);
  await undo(page, callNumber).click();
  await expect(making.getByText(callNumber, { exact: true })).toBeVisible(within);
  await expect(ready.getByText(callNumber, { exact: true })).toBeHidden();

  // Bấm xong một món thì ly của món đó đầy
  await page.waitForTimeout(500);
  const { callNumber: two } = await sell(["Cà phê sữa đá", "Bạc xỉu"]);
  const pending = making.getByRole("listitem").filter({ hasText: two }).locator(".pending");
  await expect(pending).toHaveCount(2, within);
  await itemIn(page, two, /Bạc xỉu/).click();
  await expect(pending).toHaveCount(1, within);
  await tv.context().close();
});

test("chạm đúp Xong đơn không làm xong luôn đơn dồn vào chỗ đó", async ({ page }) => {
  await onlyCounterB(page);
  const [first, second] = [await sell(["Cà phê đen"]), await sell(["Bạc xỉu"])];
  await openKds(page);
  const spot = await finish(page, first.callNumber).boundingBox();
  if (!spot) throw new Error("Không thấy nút Xong đơn");
  const [x, y] = [spot.x + spot.width / 2, spot.y + spot.height / 2];

  await page.mouse.click(x, y);
  await expect(card(page, first.callNumber)).toBeHidden();
  // Nút của đơn sau đã nằm đúng dưới ngón tay
  const moved = await finish(page, second.callNumber).boundingBox();
  expect(moved && x > moved.x && x < moved.x + moved.width && y > moved.y && y < moved.y + moved.height).toBe(true);
  await page.mouse.click(x, y);

  await page.waitForTimeout(700);
  await expect(card(page, second.callNumber)).toBeVisible();
  await page.mouse.click(x, y);
  await expect(card(page, second.callNumber)).toBeHidden();
});

test("đơn chưa xác nhận: thẻ mờ, sau 10 giây thành KIỂM PHIẾU, Không có phiếu thì pha được (QD-30)", async ({
  page,
}) => {
  // Tablet nhanh 3 giờ. Tính theo giờ của nó thì thẻ thành KIỂM PHIẾU ngay
  await page.addInitScript(() => {
    const real = Date.now;
    Date.now = () => real() + 3 * 3600_000;
  });
  await onlyCounterB(page);
  const before = await sell(["Cà phê đen"]);
  await openKds(page);
  const order = await sell(["Cà phê sữa đá", "Bạc xỉu", "Latte"], { confirm: false });
  const saved = Date.now();
  const after = await sell(["Cà phê đen"]);
  const mine = card(page, order.callNumber);

  await expect(mine).toContainText("Chờ máy bán hàng");
  await expect(mine).toContainText("0 phút");
  await expect(card(page, after.callNumber)).toBeVisible();
  for (const button of await mine.getByRole("button").all()) await expect(button).toBeDisabled();
  await expect(finish(page, order.callNumber)).toBeHidden();
  const spots = () => Promise.all([before, order, after].map((o) => card(page, o.callNumber).boundingBox()));
  const places = await spots();

  const noTicket = mine.getByRole("button", { name: "Không có phiếu, pha theo KDS" });
  await page.waitForTimeout(8000 - (Date.now() - saved));
  await expect(noTicket).toBeHidden();
  await expect(noTicket).toBeVisible({ timeout: 5000 });
  expect(Date.now() - saved).toBeGreaterThan(9500);
  await expect(mine).toContainText(`Có phiếu dải đen ${order.callNumber}`);
  await expect(itemIn(page, order.callNumber, /Latte/)).toBeHidden();
  expect(await spots()).toEqual(places);

  // Chưa gửi được: thẻ vẫn sáng, còn nhớ sau khi tải lại, nhưng chưa bấm xong được
  await page.route(CONFIRMATION, (route) => route.abort());
  await noTicket.click();
  await expect(itemIn(page, order.callNumber, /Latte/)).toBeVisible();
  await expect(finish(page, order.callNumber)).toBeDisabled();
  expect(await spots()).toEqual(places);
  await page.reload();
  await expect(finish(page, order.callNumber)).toBeDisabled();
  await expect(noTicket).toBeHidden();

  await page.unroute(CONFIRMATION);
  await page.reload();
  await expect(finish(page, order.callNumber)).toBeEnabled();
  const active: ActiveOrders = await (await page.request.get("/api/orders/active")).json();
  expect(active.orders.find((o) => o.id === order.id)?.confirmedAt).not.toBeNull();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("bvl-kds-no-ticket"))).toBe("[]");
});

test("mất tin SignalR thì đơn vẫn hiện sau lần hỏi lại 15 giây", async ({ page }) => {
  await page.route("**/hubs/**", (route) => route.abort());
  await openKds(page);
  const { callNumber } = await sell(["Cà phê đen"]);
  await page.waitForTimeout(3000);
  await expect(card(page, callNumber)).toBeHidden();
  await expect(finish(page, callNumber)).toBeEnabled({ timeout: 14_000 });
});

test("mất mạng: báo rõ, khóa bấm xong, Không có phiếu vẫn làm thẻ sáng, có mạng thì tự gửi", async ({ page }) => {
  const { callNumber } = await sell(["Cà phê đen"]);
  const unsure = await sell(["Bạc xỉu"], { confirm: false });
  await openKds(page);
  await page.context().setOffline(true);
  await expect(page.getByRole("status")).toContainText("Mất mạng");
  await expect(finish(page, callNumber)).toBeDisabled();
  await card(page, unsure.callNumber)
    .getByRole("button", { name: /^Không có phiếu/ })
    .click({ timeout: 15_000 });
  await expect(finish(page, unsure.callNumber)).toBeDisabled();

  await page.context().setOffline(false);
  await expect(finish(page, callNumber)).toBeEnabled();
  await expect(finish(page, unsure.callNumber)).toBeEnabled();
});

test("lần bấm không lưu được thì báo, và bấm lại được", async ({ page }) => {
  const { callNumber } = await sell(["Cà phê đen"]);
  await openKds(page);
  await page.route("**/ready", (route) => route.abort(), { times: 1 });
  await finish(page, callNumber).click();
  await expect(page.getByRole("alert")).toContainText("Chưa lưu được lần bấm vừa rồi");
  await expect(finish(page, callNumber)).toBeEnabled();
  await finish(page, callNumber).click();
  await expect(card(page, callNumber)).toBeHidden();
  await expect(page.getByRole("alert")).toBeHidden();
});

test("đang tải, trống, lỗi, máy lạ và máy không phải KDS", async ({ page }) => {
  // Hub nối xong thì trang tự tải lại, tranh với từng bước ở đây
  await page.route("**/hubs/**", (route) => route.abort());
  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route(ACTIVE, async (route) => {
    await held;
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), orders: [] } });
  });
  await page.goto("/kds");
  await expect(page.getByText("Đang tải đơn…")).toBeVisible();
  answer();
  await expect(page.getByText("Chưa có đơn nào phải làm.")).toBeVisible();

  await page.unroute(ACTIVE);
  await page.route(ACTIVE, (route) => route.fulfill({ status: 502, body: "Bad gateway" }));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Chưa tải được đơn" })).toBeVisible();
  await page.unroute(ACTIVE);
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("status")).toHaveText(/đơn đang làm$/);

  const { callNumber } = await sell(["Cà phê đen"]);
  await useCounter(page.context(), "dev-pos-b");
  await page.goto("/kds");
  await finish(page, callNumber).click();
  const notKds = page.getByRole("heading", { name: "Máy này không phải máy pha chế" });
  await expect(notKds).toBeVisible();
  // Lần tải kế tiếp không xóa lời báo
  const reloaded = page.waitForResponse(ACTIVE);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await reloaded;
  await page.waitForTimeout(200);
  await expect(notKds).toBeVisible();
  await page.context().clearCookies();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Máy này chưa được đăng ký" })).toBeVisible();
});

test("tên 60 ký tự và ghi chú 200 ký tự không tràn ở 1280×800, chữ đủ to (BH-3)", async ({ page }) => {
  const { callNumber } = await sell([LONG_NAME], { note: LONG_NOTE });
  await openKds(page);
  await expect(itemIn(page, callNumber, /ô long/)).toContainText(LONG_NOTE);
  const overflowing = await page
    .locator(".kds *:not(.visually-hidden)")
    .evaluateAll((elements) =>
      elements
        .filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline")
        .map((e) => e.outerHTML.slice(0, 120)),
    );
  expect(overflowing).toEqual([]);
  const size = (text: string) =>
    card(page, callNumber)
      .getByText(text, { exact: true })
      .evaluate((e) => Number.parseFloat(getComputedStyle(e).fontSize));
  expect(await size(LONG_NAME)).toBeGreaterThanOrEqual(28);
  expect(await size(callNumber)).toBeGreaterThanOrEqual(48);
});
