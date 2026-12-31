import { expect, type Page, type Request, type Route, test } from "@playwright/test";
import { useCounter, useDevice } from "./devices.ts";

const ORDERS = "**/api/orders";
const LONG_NAME = "Trà sữa ô long nướng kem trứng muối, trân châu đường đen nhỏ";
const LONG_NOTE = "Khách dị ứng sữa bò, rửa kỹ bình trước khi pha. ".repeat(5).slice(0, 200);

const tap = (page: Page, name: string | RegExp) => page.getByRole("button", { name }).first().click();
const slip = (page: Page) => page.locator(".slip");
const payButton = (page: Page) => slip(page).getByRole("button", { name: "Thu tiền" });
const pay = async (page: Page, way: string | RegExp = "Đủ tiền") => {
  await payButton(page).click();
  await tap(page, way);
};

// Ghi lại các đơn trang gửi đi
const watchOrders = (page: Page) => {
  const sent: Request[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/api/orders")) sent.push(request);
  });
  return sent;
};
const openPos = async (page: Page) => {
  await page.goto("/pos");
  await expect(page.getByRole("button", { name: /^Cà phê sữa đá/ })).toBeVisible();
};
const outbox = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ step: string }[]>((resolve) => {
        const open = indexedDB.open("bvl-pos");
        open.onsuccess = () => {
          const all = open.result.transaction("outbox").objectStore("outbox").getAll();
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result);
          };
        };
      }),
  );

test.beforeEach(async ({ page }) => {
  await useCounter(page.context(), "dev-pos-a");
  await openPos(page);
});

test("bán đơn điển hình trong 5 chạm, tiền thối ở lại tới đơn kế tiếp", async ({ page }) => {
  const confirmed = page.waitForResponse((r) => r.url().endsWith("/confirmation") && r.ok());
  const created = page.waitForResponse(ORDERS);

  await tap(page, /^Cà phê sữa đá/);
  await tap(page, "Ít đường");
  await tap(page, /^Bạc xỉu/);
  await expect(page.getByTestId("total")).toHaveText("61.000 đ");
  await tap(page, "Thu tiền");
  await tap(page, "Đủ tiền");

  await expect(slip(page)).toContainText("Đã lưu");
  await expect(page.getByTestId("change")).toHaveText("Đủ tiền");
  const response = await created;
  expect(response.status()).toBe(201);
  const order = response.request().postDataJSON();
  expect(order).toMatchObject({ total: 61000, payment: { method: "cash", cashTendered: 61000 } });
  expect(order.items.map((i: { productName: string }) => i.productName)).toEqual(["Cà phê sữa đá", "Bạc xỉu"]);
  await confirmed;
  await expect.poll(() => outbox(page)).toEqual([]);

  // Ô món bỏ qua lần chạm trong 0,5 giây sau khi thu tiền (BH-7a)
  await page.waitForTimeout(500);
  await tap(page, /^Latte/);
  await expect(page.getByTestId("change")).toBeHidden();
  const number = (text: string | null) => Number(text?.match(/A(\d+)/)?.[1]);
  expect(number(await slip(page).locator("h2").textContent())).toBeGreaterThan(number(order.callNumber));
});

test("tiền thối theo số khách đưa, chọn sẵn hoặc gõ tay (BH-5)", async ({ page }) => {
  await tap(page, /^Cà phê sữa đá/);
  await pay(page, "50.000 đ");
  await expect(page.getByTestId("change")).toHaveText("21.000 đ");
  await expect(slip(page)).toContainText("Đã lưu");

  await page.waitForTimeout(500);
  await tap(page, /^Cà phê sữa đá/);
  await payButton(page).click();
  const submit = page.getByRole("button", { name: "Thu số này" });
  for (const key of ["2", "8", "000"]) await page.getByRole("button", { name: key, exact: true }).click();
  await expect(page.locator("#typed-result")).toHaveText("Còn thiếu 1.000 đ");
  await expect(submit).toBeDisabled();
  await page.getByLabel("Số khác").fill("70.000");
  await submit.click();
  await expect(page.getByTestId("change")).toHaveText("41.000 đ");
  await expect(slip(page)).toContainText("Đã lưu");
});

test("chạm đúp chỉ ra một đơn, không thêm món vào đơn kế tiếp (BH-7a)", async ({ page }) => {
  const sent = watchOrders(page);
  await tap(page, /^Cà phê sữa đá/);

  await payButton(page).dblclick();
  await expect(page.getByRole("button", { name: "Đủ tiền" })).toBeVisible();
  expect(sent).toHaveLength(0);

  // Chạm thứ hai rơi đúng vào ô "Cà phê sữa đá" vừa hiện lại
  const target = await page.getByRole("button", { name: "Đủ tiền" }).boundingBox();
  if (!target) throw new Error("Không thấy nút Đủ tiền");
  await page.mouse.dblclick(target.x + target.width / 3, target.y + 40, { delay: 40 });

  await expect(slip(page)).toContainText("Đã lưu");
  await page.waitForTimeout(700);
  await expect(page.getByTestId("change")).toBeVisible();
  expect(sent).toHaveLength(1);
});

test("mất phản hồi thì khóa bán, tải lại trang hay gửi lại vẫn chỉ một đơn (BH-7b)", async ({ page }) => {
  const sent = watchOrders(page);
  const answers: number[] = [];
  let lose = true;
  await page.route(ORDERS, async (route: Route) => {
    // Server đã lưu, chỉ câu trả lời là không tới
    const answer = await route.fetch();
    answers.push(answer.status());
    if (!lose) await route.fulfill({ response: answer });
  });
  await tap(page, /^Cà phê sữa đá/);
  await pay(page, "50.000 đ");

  const unsure = page.getByRole("heading", { name: /^Chưa rõ đơn A\d+ đã lưu chưa$/ });
  await expect(unsure).toBeVisible({ timeout: 4500 });
  await expect(slip(page)).toContainText("thối 21.000 đ");
  await expect(page.getByRole("button", { name: /^Latte/ })).toBeDisabled();

  await page.reload();
  await expect(unsure).toBeVisible();
  await expect.poll(() => sent.length).toBe(2);
  await expect(page.getByText("Đang lưu…")).toBeHidden({ timeout: 4500 });
  await expect(unsure).toBeVisible();

  lose = false;
  await page.getByRole("button", { name: "Gửi lại" }).click();
  await expect(slip(page)).toContainText("Đã lưu");
  await expect(page.getByTestId("change")).toHaveText("21.000 đ");
  expect(answers).toEqual([201, 200, 200]);
  expect(new Set(sent.map((r) => r.postData())).size).toBe(1);
  await expect(page.getByRole("button", { name: /^Latte/ })).toBeEnabled();
});

test("nhóm bắt buộc chưa chọn thì khóa thu tiền, topping không vượt số tối đa (BH-1)", async ({ page }) => {
  await tap(page, "Bánh");
  await tap(page, /^Croissant bơ/);
  await expect(payButton(page)).toBeDisabled();
  await expect(payButton(page)).toContainText("Croissant bơ: chưa chọn làm nóng");
  await tap(page, "Không làm nóng");
  await expect(payButton(page)).toBeEnabled();

  await tap(page, "Trà");
  await expect(page.getByRole("button", { name: /^Trà vải/ })).toBeDisabled();
  await tap(page, /^Trà đào/);
  // Chạm liền tay, không chờ màn hình cập nhật
  await page.getByRole("group", { name: "Topping" }).evaluate((group) => {
    for (const button of group.querySelectorAll("button")) button.click();
  });
  await expect(slip(page)).toContainText("Trân châu, Thạch cà phê, Kem muối");
  await expect(page.getByTestId("total")).toHaveText("91.000 đ");
});

for (const [width, height] of [
  [1366, 768],
  [1920, 1080],
] as const)
  test(`tên 60 ký tự và ghi chú 200 ký tự không tràn ở ${width}×${height} (BH-3)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    expect(LONG_NAME).toHaveLength(60);
    await tap(page, "Trà");
    await tap(page, LONG_NAME);
    await tap(page, /^Kem muối/);
    await page.getByLabel("Ghi chú").pressSequentially(`${LONG_NOTE}thừa`);
    await expect(slip(page)).toContainText(LONG_NOTE);

    const overflowing = await page
      .locator(".pos *:not(.visually-hidden)")
      .evaluateAll((elements) =>
        elements
          .filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline")
          .map((e) => e.outerHTML.slice(0, 120)),
      );
    expect(overflowing).toEqual([]);
    for (const text of [LONG_NAME, LONG_NOTE, "65.000 đ"])
      await expect(slip(page).getByText(text, { exact: true }).first()).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("region", { name: "Menu" }).getByText("55.000 đ")).toBeInViewport({ ratio: 1 });

    const created = page.waitForRequest(ORDERS);
    await pay(page);
    expect((await created).postDataJSON().items[0]).toMatchObject({ productName: LONG_NAME, note: LONG_NOTE });
    await expect(slip(page)).toContainText("Đã lưu");
  });

test("tải lại trang thì giỏ và số gọi còn nguyên, bỏ món hoàn tác được", async ({ page }) => {
  await tap(page, /^Cà phê sữa đá/);
  await tap(page, /^Bạc xỉu/);
  // Ô ghi chú của món trước còn hiện tới khi món mới lưu xong
  await expect(page.getByRole("region", { name: "Tùy chọn cho Bạc xỉu" })).toBeVisible();
  await page.getByLabel("Ghi chú").fill("ít ngọt");
  await expect(slip(page)).toContainText("ít ngọt");
  const before = await slip(page).locator("h2").textContent();
  await page.reload();
  await expect(slip(page)).toContainText("ít ngọt");
  await expect(slip(page).locator("h2")).toHaveText(before ?? "");

  await tap(page, "Bỏ Cà phê sữa đá M");
  await expect(page.getByTestId("total")).toHaveText("32.000 đ");
  await tap(page, "Hoàn tác");
  await expect(page.getByTestId("total")).toHaveText("61.000 đ");
  await expect(slip(page).locator(".line").first()).toContainText("Cà phê sữa đá");
});

test("giá đổi thì giữ giỏ, hiện giá mới, thu lại bằng đúng mã đơn cũ (BH-2)", async ({ page }) => {
  const sent = watchOrders(page);
  await tap(page, /^Cà phê sữa đá/);
  await expect(page.getByTestId("total")).toHaveText("29.000 đ");
  await page.route(
    ORDERS,
    (route) => route.fulfill({ status: 409, json: { code: "PRICE_CHANGED", items: [], total: 31000 } }),
    { times: 1 },
  );
  await page.route("**/api/pos/state", async (route) => {
    const response = await route.fetch();
    const state = await response.json();
    state.menu.categories[0].products[0].variants[0].price = 31000;
    await route.fulfill({ response, json: state });
  });
  await pay(page);

  await expect(page.getByRole("alert")).toContainText("Đơn chưa được lưu. Giá vừa đổi.");
  await expect(page.getByTestId("total")).toHaveText("31.000 đ");
  expect(await outbox(page)).toEqual([]);
  await expect(page.getByText("đã cầm tiền của khách")).toBeHidden();
  await page.reload();
  await expect(page.getByTestId("total")).toHaveText("31.000 đ");
  await page.route(ORDERS, (route) => route.abort());
  await pay(page);
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]?.postDataJSON()).toMatchObject({ id: sent[0]?.postDataJSON().id, total: 31000 });
});

test("đơn chưa rõ gửi lại mà bị từ chối thì nhắc số tiền đã cầm, tới khi lưu được (BH-5)", async ({ page }) => {
  const held = slip(page).getByText(/đã cầm tiền của khách: khách đưa 50.000 đ, đã báo thối 21.000 đ/);
  const loseThenRefuse = async () => {
    await page.route(ORDERS, (route) => route.abort(), { times: 1 });
    await tap(page, /^Cà phê sữa đá/);
    await pay(page, "50.000 đ");
    await expect(page.getByRole("heading", { name: /^Chưa rõ đơn/ })).toBeVisible();
    await page.route(ORDERS, (route) => route.fulfill({ status: 409, json: { code: "ITEM_SOLD_OUT", items: [] } }), {
      times: 1,
    });
    await tap(page, "Gửi lại");
    await expect(held).toBeVisible();
  };

  await loseThenRefuse();
  await expect(page.getByRole("alert").first()).toContainText("Đơn chưa được lưu. Có món vừa hết.");
  // Còn nguyên khi sửa đơn, tải lại trang và lúc thu tiền
  await tap(page, "Thêm một Cà phê sữa đá M");
  await expect(page.getByTestId("total")).toHaveText("58.000 đ");
  await page.reload();
  await expect(held).toBeVisible();
  await payButton(page).click();
  await expect(held).toBeVisible();
  await tap(page, "Đủ tiền");
  await expect(slip(page)).toContainText("Đã lưu");
  await expect(held).toBeHidden();

  // Làm đúng lời báo: bỏ món hết, chọn món khác cho chính khách đó. Vẫn phải nhắc
  await page.waitForTimeout(500);
  await loseThenRefuse();
  await tap(page, "Bỏ Cà phê sữa đá M");
  await expect(held).toBeVisible();
  await page.waitForTimeout(500);
  await tap(page, /^Bạc xỉu/);
  await expect(page.getByTestId("total")).toHaveText("32.000 đ");
  await expect(held).toBeVisible();
  await payButton(page).click();
  await expect(held).toBeVisible();

  // Khách lấy lại tiền
  await tap(page, "Đã trả lại hết tiền cho khách");
  await expect(held).toBeHidden();
  await page.reload();
  await expect(page.getByTestId("total")).toHaveText("32.000 đ");
  await expect(held).toBeHidden();
});

test("số gọi bị trùng thì tự lấy số mới, vẫn một đơn (BH-7e)", async ({ page, browser }) => {
  await tap(page, /^Cà phê sữa đá/);
  await pay(page);
  await expect(slip(page)).toContainText("Đã lưu");

  // Máy khác cùng chữ cái, mất dữ liệu và chưa biết số nào đã dùng
  const other = await (await browser.newContext()).newPage();
  await other.route("**/api/pos/state", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), lastCallNumber: 0 } });
  });
  const sent = watchOrders(other);
  await useCounter(other.context(), "dev-pos-a");
  await openPos(other);
  await tap(other, /^Cà phê sữa đá/);
  await expect(slip(other).locator("h2")).toHaveText("Đơn A01");
  await pay(other);

  await expect(slip(other)).toContainText("Đã lưu");
  const last = sent.at(-1)?.postDataJSON();
  expect(last.callNumber).not.toBe("A01");
  await expect(slip(other).locator("h2")).toHaveText(`Đơn ${last.callNumber}`);
  expect(new Set(sent.map((r) => r.postDataJSON().id)).size).toBe(1);
});

test("mất lời xác nhận thì bán tiếp được, và gửi lại sau (QD-30)", async ({ page }) => {
  await page.route("**/confirmation", (route) => route.abort());
  await tap(page, /^Cà phê sữa đá/);
  await pay(page);
  await expect(slip(page)).toContainText("Đã lưu");
  expect((await outbox(page)).map((e) => e.step)).toEqual(["confirming"]);
  await expect(page.getByRole("button", { name: /^Latte/ })).toBeEnabled();

  await page.unroute("**/confirmation");
  await page.reload();
  await expect.poll(() => outbox(page)).toEqual([]);
});

test("mất mạng thì khóa thu tiền có lời giải thích, có mạng lại thì tự mở", async ({ page }) => {
  await tap(page, /^Cà phê sữa đá/);
  await page.context().setOffline(true);
  await expect(page.getByText("Mất mạng, đang thử nối lại")).toBeVisible();
  await expect(payButton(page)).toBeDisabled();
  await expect(payButton(page)).toContainText("Mất mạng, chưa thu tiền được");
  await page.context().setOffline(false);
  await expect(payButton(page)).toBeEnabled();
});

test("máy lạ và máy pha chế không vào bán hàng được", async ({ page }) => {
  await useDevice(page.context(), "dev-kds");
  await page.goto("/pos");
  await expect(page.getByRole("heading", { name: "Máy này không phải máy bán hàng" })).toBeVisible();
  await page.context().clearCookies();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Máy này chưa được đăng ký" })).toBeVisible();
});

test("chưa mở ca thì nút thu tiền nói rõ ngay khi giỏ còn trống", async ({ page }) => {
  await page.route("**/api/pos/state", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), shift: null } });
  });
  await openPos(page);
  await expect(payButton(page)).toBeDisabled();
  await expect(payButton(page)).toContainText("Chưa mở ca");
});

test("mở lại trang lúc mất mạng thì báo đơn dở, có mạng thì tự gửi lại (BH-7b)", async ({ page }) => {
  const sent = watchOrders(page);
  const api = /:\d+\/api\//;
  await page.route(api, (route) => route.abort());
  await tap(page, /^Cà phê sữa đá/);
  await pay(page);
  await expect(page.getByRole("heading", { name: /^Chưa rõ đơn/ })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Đơn A\d+ đã thu tiền còn giữ trên máy này/)).toBeVisible();

  await page.unroute(api);
  await tap(page, "Thử lại");
  await expect(slip(page)).toContainText("Đã lưu");
  expect(new Set(sent.map((r) => r.postData())).size).toBe(1);
});
