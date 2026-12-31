import { expect, type Page, test, type WebSocketRoute } from "@playwright/test";
import { useDevice } from "./devices.ts";

// Đơn giả, để không tranh đơn với các file chạy cùng lúc. Đơn thật trên TV nằm ở kds.spec.ts
const ACTIVE = "**/api/orders/active";
const WARNING = /^Mất kết nối, số có thể đã cũ/;

const item = (productName: string, { quantity = 1, done = false } = {}) => ({
  id: productName,
  productName,
  variantName: "M",
  quantity,
  note: "",
  modifiers: [],
  doneAt: done ? new Date().toISOString() : null,
});
const order = (callNumber: string, readyAt: number | null = null, items: object[] = []) => ({
  id: callNumber,
  callNumber,
  status: readyAt === null ? "in_progress" : "ready",
  soldAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  confirmedAt: null,
  readyAt: readyAt === null ? null : new Date(readyAt).toISOString(),
  items,
});
const numbers = (first: number, count: number) =>
  Array.from({ length: count }, (_, i) => `A${String(first + i).padStart(2, "0")}`);

const show = (page: Page, orders: object[]) =>
  page.route(ACTIVE, (route) =>
    route.fulfill({ json: { serverTime: new Date().toISOString(), warnMinutes: 5, lateMinutes: 10, orders } }),
  );
const column = (page: Page, name: string) => page.getByRole("region", { name });
// Hình món trên kệ, và những hình còn nhạt vì chưa pha xong
const glasses = (page: Page, name: string) => column(page, name).locator("svg");
const pending = (page: Page, name: string) => column(page, name).locator(".pending svg");
// Chữ hay hình tràn khỏi kệ của nó, tràn xuống kệ dưới, hoặc đè lên tên kệ. Kem của ly đá xay vẽ vượt khung svg nên đo từng nét
const overflowing = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll(".display section")].flatMap((section) => {
      const outer = section.getBoundingClientRect();
      const top = section.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      return [...section.querySelectorAll("li, h2, p, .glasses, svg, svg *, b")]
        .filter((e) => {
          const box = e.getBoundingClientRect();
          const inside = e.closest("li")?.getBoundingClientRect() ?? outer;
          return (
            box.bottom > outer.bottom + 1 ||
            box.left < inside.left - 1 ||
            box.right > inside.right + 1 ||
            e.scrollWidth > e.clientWidth + 1 ||
            (!e.closest("header") && box.top < top - 1)
          );
        })
        .map((e) => `${e.tagName} ${e.textContent}`);
    }),
  );
// Khoảng trống hẹp nhất giữa hai số cạnh nhau, tính theo phần chữ thật, so với cỡ chữ
const narrowestGap = (page: Page) =>
  page.evaluate(() => {
    const boxes = [...document.querySelectorAll(".display li")].map((li) => {
      const range = document.createRange();
      range.selectNode(li.lastChild ?? li);
      return { box: range.getBoundingClientRect(), size: Number.parseFloat(getComputedStyle(li).fontSize) };
    });
    return Math.min(
      ...boxes.slice(1).flatMap(({ box, size }, i) => {
        const before = boxes[i]?.box;
        return before && Math.abs(before.top - box.top) < 1 ? [(box.left - before.right) / size] : [];
      }),
    );
  });
const shown = (page: Page, name: string) => column(page, name).getByRole("listitem").allTextContents();

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await useDevice(page.context(), "dev-display");
});
test.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

test("đang tải, trống, lỗi, máy lạ", async ({ page }) => {
  await page.route("**/hubs/**", (route) => route.abort());
  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route(ACTIVE, async (route) => {
    await held;
    await route.fulfill({
      json: { serverTime: new Date().toISOString(), warnMinutes: 5, lateMinutes: 10, orders: [] },
    });
  });
  await page.goto("/display");
  await expect(page.getByRole("status")).toHaveText("Đang tải số…");
  // Chưa biết có đơn hay không thì không nói là trống
  await expect(page.getByText("Chưa có đơn")).toBeHidden();
  answer();
  await expect(page.getByText("Chưa có đơn")).toBeVisible();
  await expect(page.getByText("Chưa có món xong")).toBeVisible();

  await page.unroute(ACTIVE);
  await page.route(ACTIVE, (route) => route.fulfill({ status: 502, body: "Bad gateway" }));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Chưa tải được số" })).toBeVisible();
  await page.unroute(ACTIVE);
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(column(page, "Đang làm")).toBeVisible();

  await page.context().clearCookies();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Máy này chưa được đăng ký" })).toBeVisible();
});

test("hub đứt thì cảnh báo và đổi dáng số, nối lại thì tự hết (GS-2)", async ({ page }) => {
  let hub: WebSocketRoute | undefined;
  await page.routeWebSocket(/hubs\/store/, (socket) => {
    hub = socket;
    socket.connectToServer();
  });
  await show(page, [order("A05"), order("A04", Date.now())]);
  await page.goto("/display");
  await expect(page.getByText("A04")).toBeVisible();
  await expect.poll(() => hub !== undefined).toBe(true);
  await page.waitForTimeout(500);
  await expect(page.getByRole("status")).toBeEmpty();
  const color = () => page.getByText("A04").evaluate((e) => getComputedStyle(e).color);
  const fresh = await color();

  // Chặn cả bước negotiate, không thì SignalR chuyển sang cách nối khác
  await page.route("**/hubs/**", (route) => route.abort());
  await hub?.close();
  await expect(page.getByRole("status")).toHaveText(WARNING, { timeout: 2000 });
  expect(await color()).not.toBe(fresh);
  // Vẫn hỏi lại được theo giờ, nhưng chưa có hub thì còn cảnh báo
  await page.waitForTimeout(6000);
  await expect(page.getByRole("status")).toHaveText(WARNING);

  await page.unroute("**/hubs/**");
  await expect(page.getByRole("status")).toBeEmpty({ timeout: 12_000 });
  expect(await color()).toBe(fresh);
});

test("hub nối lại mà tải đơn chưa được, hoặc đứt lại lúc đang tải, thì còn cảnh báo (GS-2)", async ({ page }) => {
  const hubs: WebSocketRoute[] = [];
  await page.routeWebSocket(/hubs\/store/, (socket) => {
    hubs.push(socket);
    socket.connectToServer();
  });
  await show(page, [order("A05")]);
  await page.goto("/display");
  await expect(page.getByText("A05")).toBeVisible();
  await expect.poll(() => hubs.length).toBe(1);
  await page.waitForTimeout(500);
  const status = page.getByRole("status");
  await expect(status).toBeEmpty();

  await page.unroute(ACTIVE);
  await page.route(ACTIVE, (route) => route.fulfill({ status: 500, body: "" }));
  await hubs[0]?.close();
  await expect(status).toHaveText(WARNING);
  await expect.poll(() => hubs.length, { timeout: 10_000 }).toBe(2);
  await page.waitForTimeout(1500);
  await expect(status).toHaveText(WARNING);

  // Tải được khi hub đang nối thì hết cảnh báo
  await page.unroute(ACTIVE);
  await show(page, [order("A06")]);
  await expect(page.getByText("A06")).toBeVisible({ timeout: 8000 });
  await expect(status).toBeEmpty();

  // Lần tải sau khi nối lại kéo dài 2 giây, hub đứt giữa chừng
  await page.unroute(ACTIVE);
  await hubs[1]?.close();
  await expect(status).toHaveText(WARNING);
  await page.route(ACTIVE, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await route.fulfill({
      json: { serverTime: new Date().toISOString(), warnMinutes: 5, lateMinutes: 10, orders: [order("A07")] },
    });
  });
  await expect.poll(() => hubs.length, { timeout: 10_000 }).toBe(3);
  await page.waitForTimeout(800);
  await page.route("**/hubs/**", (route) => route.abort());
  await hubs[2]?.close();
  await expect(page.getByText("A07")).toBeVisible({ timeout: 8000 });
  await expect(status).toHaveText(WARNING);
});

test("hub còn mà quá 30 giây không tải lại được thì cảnh báo, tải được thì tự hết (GS-2)", async ({ page }) => {
  test.setTimeout(60_000);
  await show(page, [order("A05")]);
  await page.goto("/display");
  await expect(page.getByText("A05")).toBeVisible();
  await page.waitForTimeout(1000);
  await page.unroute(ACTIVE);
  await page.route(ACTIVE, (route) => route.abort());
  const cut = Date.now();

  await page.waitForTimeout(25_000);
  await expect(page.getByRole("status")).toBeEmpty();
  await expect(page.getByRole("status")).toHaveText(WARNING, { timeout: 8000 });
  expect(Date.now() - cut).toBeGreaterThan(27_000);
  await expect(page.getByText("A05")).toBeVisible();

  await page.unroute(ACTIVE);
  await show(page, [order("A06")]);
  await expect(page.getByRole("status")).toBeEmpty({ timeout: 8000 });
  await expect(page.getByText("A06")).toBeVisible();
});

for (const [size, first] of [
  [{ width: 1920, height: 1080 }, 1],
  [{ width: 1920, height: 1080 }, 98],
  [{ width: 1280, height: 720 }, 1],
  [{ width: 1920, height: 940 }, 100],
] as const)
  test(`đông đơn từ số ${first} ở ${size.width}×${size.height}: số to, không tràn, không giấu`, async ({ page }) => {
    await page.setViewportSize(size);
    const making = numbers(first, 14);
    const ready = numbers(first + 14, 14);
    const at = Date.now();
    await show(page, [...making.map((n) => order(n)), ...ready.map((n, i) => order(n, at + i * 1000))]);
    await page.goto("/display");
    await expect(page.getByText("số nữa").first()).toBeVisible();

    // "Đang làm" cũ nhất đứng đầu, "Mời lấy" vừa xong đứng đầu. Số không vừa thì nói còn bao nhiêu
    expect(await shown(page, "Đang làm")).toEqual(making.slice(0, 10));
    expect(await shown(page, "Mời lấy")).toEqual(ready.reverse().slice(0, 10));
    for (const name of ["Đang làm", "Mời lấy"]) await expect(column(page, name)).toContainText("và 4 số nữa");

    expect(await overflowing(page)).toEqual([]);
    const px = await page
      .getByRole("listitem")
      .first()
      .evaluate((e) => Number.parseFloat(getComputedStyle(e).fontSize));
    // 160px ở 1920×1080, màn hình khác thì theo tỷ lệ
    expect(px).toBeGreaterThanOrEqual(160 * Math.min(size.width / 1920, size.height / 1080) - 0.1);
  });

test("ly đầy theo từng món pha xong, đơn nhiều món thì ghi còn mấy món (QD-45)", async ({ page }) => {
  const latte = item("Latte", { done: true });
  await show(page, [
    order("A05", null, [latte, item("Trà đào")]),
    order("A06", null, [item("Latte", { quantity: 4, done: true }), item("Tiramisu")]),
    order("A04", Date.now(), [latte]),
  ]);
  await page.goto("/display");
  await expect(page.getByText("A05")).toBeVisible();
  await expect(glasses(page, "Đang làm")).toHaveCount(4);
  await expect(pending(page, "Đang làm")).toHaveCount(1);
  await expect(column(page, "Đang làm").getByText("+3")).toBeVisible();
  await expect(glasses(page, "Mời lấy")).toHaveCount(1);
  await expect(pending(page, "Mời lấy")).toHaveCount(0);
});

test("vắng khách thì kệ bày món của quán, một kệ trống thì chỉ bày ly rỗng", async ({ page }) => {
  await show(page, []);
  await page.goto("/display");
  await expect(page.getByText("Chưa có món xong")).toBeVisible();
  const filled = column(page, "Mời lấy").locator("svg polygon");
  await expect(filled).not.toHaveCount(0);
  await expect(glasses(page, "Đang làm")).not.toHaveCount(0);
  expect(await overflowing(page)).toEqual([]);

  // Khách đang chờ không được tưởng ly bày trên kệ là món của mình
  await page.unroute(ACTIVE);
  await show(page, [order("A05", null, [item("Latte")])]);
  await page.reload();
  await expect(page.getByText("A05")).toBeVisible();
  await expect(glasses(page, "Mời lấy")).not.toHaveCount(0);
  await expect(filled).toHaveCount(0);
});

for (const count of [1, 3, 4, 5, 6])
  test(`mỗi kệ ${count} đơn nhiều món, số ba chữ số: không tràn, không đè nhau`, async ({ page }) => {
    const items = [item("Matcha đá xay", { quantity: 12 }), item("Croissant bơ")];
    const orders = numbers(100, count).map((n) => order(n, null, items));
    const ready = numbers(200, count).map((n, i) => order(n, Date.now() + i, items));
    await show(page, [...orders, ...ready]);
    await page.goto("/display");
    await expect(page.getByText("A100")).toBeVisible();
    await expect(page.getByRole("listitem")).toHaveCount(count * 2);
    expect(await overflowing(page)).toEqual([]);
    // Giữa hai chữ số trong một số gần như không có khoảng trống, nên từng này là đủ tách hai số
    if (count > 1) expect(await narrowestGap(page)).toBeGreaterThan(0.15);
  });
