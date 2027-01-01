import { expect, type Page, test } from "@playwright/test";
import { typePin, useCounter, useDevice } from "./devices.ts";

// Chữ nào dưới 4,5:1 so với nền đặc gần nhất, tính cả độ mờ của các thẻ bọc ngoài
const lowContrast = (page: Page) =>
  page.evaluate(() => {
    const rgba = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
    const luminance = (color: number[]) => {
      const [r = 0, g = 0, b = 0] = color.map((c) =>
        c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4,
      );
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const bad: string[] = [];
    let checked = 0;
    while (texts.nextNode()) {
      const element = texts.currentNode.parentElement;
      if (!element || !texts.currentNode.textContent?.trim() || element.closest("script, style, .visually-hidden"))
        continue;
      if (!element.checkVisibility({ visibilityProperty: true })) continue;
      let opacity = 1;
      let back: number[] | undefined;
      for (let e: Element | null = element; e; e = e.parentElement) {
        const style = getComputedStyle(e);
        opacity *= Number(style.opacity);
        const color = rgba(style.backgroundColor);
        if (!back && (color[3] ?? 1) === 1) back = color.slice(0, 3);
      }
      const behind = back ?? [255, 255, 255];
      const text = rgba(getComputedStyle(element).color)
        .slice(0, 3)
        .map((c, i) => c * opacity + (behind[i] ?? 0) * (1 - opacity));
      const [light = 0, dark = 0] = [luminance(text), luminance(behind)].sort((a, b) => b - a);
      const ratio = (light + 0.05) / (dark + 0.05);
      checked++;
      if (ratio < 4.5) bad.push(`${ratio.toFixed(2)} ${texts.currentNode.textContent}`);
    }
    return { bad, checked };
  });
const expectReadable = async (page: Page) => {
  const { bad, checked } = await lowContrast(page);
  expect(checked).toBeGreaterThan(5);
  expect(bad).toEqual([]);
};

// Hai ô chạm bất kỳ cách nhau từ 8px, mỗi ô từ 64px
const crowded = (page: Page) =>
  page.evaluate(() => {
    const spots = [...document.querySelectorAll("button")]
      .filter((b) => b.checkVisibility({ visibilityProperty: true }))
      .map((b) => ({ name: b.textContent, box: b.getBoundingClientRect() }));
    const small = spots.filter(({ box }) => box.width < 63.9 || box.height < 63.9).map(({ name }) => `nhỏ: ${name}`);
    const near = spots.flatMap((a, i) =>
      spots.slice(i + 1).flatMap((b) => {
        const x = Math.max(a.box.left, b.box.left) - Math.min(a.box.right, b.box.right);
        const y = Math.max(a.box.top, b.box.top) - Math.min(a.box.bottom, b.box.bottom);
        return Math.max(x, y) < 7.9 ? [`gần: ${a.name} | ${b.name}`] : [];
      }),
    );
    return [...small, ...near];
  });

const tap = (page: Page, name: string | RegExp) => page.getByRole("button", { name }).first().click();

test("/pos: chữ đủ tương phản, ô chạm đủ rộng và cách nhau ở mọi bước", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await useCounter(page.context(), "dev-pos-a");
  await page.goto("/pos");
  await tap(page, "Trà");
  await expect(page.getByRole("button", { name: /^Trà vải/ })).toBeDisabled();
  await tap(page, /^Trà đào/);
  await expect(page.getByRole("region", { name: "Tùy chọn cho Trà đào" })).toBeVisible();
  await expectReadable(page);
  expect(await crowded(page)).toEqual([]);

  await tap(page, "Bánh");
  await tap(page, /^Croissant bơ/);
  await expect(page.locator(".pay")).toContainText("chưa chọn làm nóng");
  await expectReadable(page);
  await tap(page, "Không làm nóng");
  await page.locator(".pay").click();
  await expect(page.getByRole("button", { name: "Đủ tiền" })).toBeVisible();
  await expectReadable(page);
  expect(await crowded(page)).toEqual([]);

  await page.context().setOffline(true);
  await expect(page.locator(".bar .offline")).toBeVisible();
  await expectReadable(page);
});

for (const viewport of [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
])
  test(`đăng nhập và ghép máy: đủ tương phản, ô chạm đủ rộng, không tràn ở ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    const fits = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("main, main section")].every(
          (e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1,
        ),
      );
    await page.setViewportSize(viewport);
    await page.goto("/pos");
    await expect(page.getByRole("heading", { name: "Máy này chưa được đăng ký" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ghép máy này" })).toBeVisible();
    expect(await crowded(page)).toEqual([]);
    expect(await fits()).toBe(true);
    expect((await lowContrast(page)).bad).toEqual([]);

    await useDevice(page.context(), "dev-pos-a");
    await page.route("**/api/session/pin", (route) =>
      route.fulfill({ status: 401, json: { code: "LOGIN_FAILED", attemptsLeft: 3 } }),
    );
    await page.goto("/pos");
    await expect(page.getByText("Chạm tên trước")).toBeVisible();
    await expectReadable(page);
    await typePin(page, "Lan", "000000");
    await expect(page.getByRole("status")).toHaveText("Sai PIN, còn 3 lần thử.");
    await expectReadable(page);
    expect(await crowded(page)).toEqual([]);
    expect(await fits()).toBe(true);
  });

test("/admin: 390×844 đủ tương phản, ô chạm đủ rộng, tên dài không tràn ở mọi bước", async ({ page }) => {
  const long = "Trần Nguyễn Hoàng Phương Uyên Thảo Nhi 12";
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const check = async () => {
    await expectReadable(page);
    expect(await crowded(page)).toEqual([]);
    expect(await fits()).toBe(true);
  };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/admin/session", (route) => route.fulfill({ status: 401, json: { code: "LOGIN_FAILED" } }));
  await page.goto("/admin");
  await page.getByLabel("Email").fill("chu@example.test");
  await page.getByLabel("Mật khẩu").fill("x");
  await page.getByLabel("Mã xác thực").fill("000000");
  await tap(page, "Đăng nhập");
  await expect(page.getByRole("alert")).toBeVisible();
  await check();

  await page.route("**/api/devices", (route) =>
    route.fulfill({
      json: [
        { id: "1", name: long, kind: "pos", callLetter: "A", registeredAt: "2027-01-05T03:10:00Z" },
        {
          id: "2",
          name: "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW",
          kind: "display",
          callLetter: null,
          registeredAt: null,
        },
      ],
    }),
  );
  await page.route("**/api/devices/*/pairing-code", (route) =>
    route.fulfill({ json: { deviceId: "2", code: "WWWWMMMM" } }),
  );
  await page.route("**/api/staff", (route) =>
    route.fulfill({
      json: [
        { id: "1", name: "Chủ", role: "owner", isActive: true },
        { id: "2", name: long, role: "staff", isActive: true },
        { id: "3", name: "Mai", role: "staff", isActive: false },
      ],
    }),
  );
  await page.reload();
  await page
    .getByRole("button", { name: /^Lấy mã ghép/ })
    .last()
    .click();
  await expect(page.getByText("WWWW-MMMM")).toBeVisible();
  await tap(page, /^Thu hồi…/);
  await tap(page, "Thêm máy");
  await check();
  await tap(page, "Nhân viên");
  await page.getByRole("button", { name: /^Sửa/ }).last().click();
  await check();
  await tap(page, "Bỏ qua");
  await tap(page, "Thêm nhân viên");
  await check();
  await page.route("**/api/staff", (route) => route.abort());
  await page.context().setOffline(true);
  await expect(page.getByText("Mất mạng, chưa sửa được")).toBeVisible();
  await check();
});

// Đơn giả, để có đủ dạng thẻ cùng lúc mà không tranh đơn với kds.spec.ts
const order = (callNumber: string, names: string[], more = {}) => {
  const now = new Date().toISOString();
  return {
    id: callNumber,
    callNumber,
    status: "in_progress",
    soldAt: now,
    createdAt: now,
    confirmedAt: now,
    readyAt: null,
    items: names.map((productName, i) => ({
      id: `${callNumber}-${i}`,
      productName,
      variantName: "",
      quantity: 1,
      note: i ? "" : "ít ngọt",
      modifiers: ["Ít đá"],
      doneAt: i ? now : null,
    })),
    ...more,
  };
};
const openKds = async (page: Page, orders: object[]) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await useDevice(page.context(), "dev-kds");
  await page.route("**/api/orders/active", (route) =>
    route.fulfill({ json: { serverTime: new Date().toISOString(), warnMinutes: 5, lateMinutes: 10, orders } }),
  );
  await page.goto("/kds");
};

test("/kds: chữ đủ tương phản, ô chạm đủ rộng và cách nhau ở mọi dạng thẻ", async ({ page }) => {
  await openKds(page, [
    order("A01", ["Bạc xỉu", "Cà phê đen", "Latte", "Tiramisu"]),
    order("A02", ["Món chưa có hình"], { confirmedAt: null, createdAt: new Date(Date.now() - 60_000).toISOString() }),
    order("A03", ["Trà đào"], { confirmedAt: null }),
    order("A04", ["Trà tắc"], { status: "ready", readyAt: new Date().toISOString() }),
    order("A05", ["Latte"], { status: "ready", readyAt: new Date().toISOString() }),
  ]);
  for (const text of ["Kiểm phiếu", "Chờ máy bán hàng", "Vừa xong"]) await expect(page.getByText(text)).toBeVisible();
  await expectReadable(page);
  expect(await crowded(page)).toEqual([]);
});

for (const first of [1, 100])
  test(`/kds: 1280×800 thấy trọn 8 đơn hai món, số gọi từ ${first}`, async ({ page }) => {
    const orders = Array.from({ length: 8 }, (_, i) =>
      order(`A${String(first + i).padStart(2, "0")}`, ["Cà phê sữa đá", "Cà phê đá xay"]),
    );
    await openKds(page, orders);
    for (const { callNumber } of orders)
      await expect(page.getByRole("listitem", { name: `Đơn ${callNumber}`, exact: true })).toBeInViewport({ ratio: 1 });
    expect(await crowded(page)).toEqual([]);
    const footer = await page.locator("footer").boundingBox();
    const last = await page.getByRole("listitem", { name: `Đơn ${orders[7]?.callNumber}` }).boundingBox();
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(footer?.y ?? 0);
  });

test("/display: chữ đủ tương phản, cả lúc mất kết nối", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await useDevice(page.context(), "dev-display");
  const orders = [
    order("A05", ["Latte"]),
    order("A07", ["Latte"]),
    order("A04", ["Latte"], { status: "ready", readyAt: new Date().toISOString() }),
    order("A06", ["Latte"], { status: "ready", readyAt: new Date().toISOString() }),
  ];
  await page.route("**/api/orders/active", (route) =>
    route.fulfill({ json: { serverTime: new Date().toISOString(), warnMinutes: 5, lateMinutes: 10, orders } }),
  );
  await page.goto("/display");
  await expect(page.getByText("A06")).toBeVisible();
  await expectReadable(page);
  await page.route("**/hubs/**", (route) => route.abort());
  await page.reload();
  await expect(page.getByRole("status")).toContainText("Mất kết nối");
  await expectReadable(page);
});
