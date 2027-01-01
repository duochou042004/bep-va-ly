import { expect, type Page, test } from "@playwright/test";
import { LAN, OWNER, runCommand, typePin, useCounter, useDevice } from "./devices.ts";

const PIN = "**/api/session/pin";
const heading = (page: Page, name: string) => page.getByRole("heading", { name });
const product = (page: Page) => page.getByRole("button", { name: /^Cà phê sữa đá/ });
const seller = (page: Page, name: string) => expect(page.locator(".bar")).toContainText(`Ca của ${name}`);
const pay = async (page: Page) => {
  await page.locator(".pay").click();
  await page.getByRole("button", { name: "Đủ tiền" }).click();
};

// Máy này không test nào khác dùng
const newCode = (device: string) => {
  const output = runCommand("pair", device);
  const code = /: ([A-Z0-9]{8}) /.exec(output)?.[1];
  if (!code) throw new Error(`Không thấy mã ghép: ${output}`);
  return code;
};

test("máy lạ nhập mã ghép thì về đúng màn hình của máy, mã sai thì báo (TK-1)", async ({ page }) => {
  await page.goto("/pos");
  await expect(heading(page, "Máy này chưa được đăng ký")).toBeVisible();
  const submit = page.getByRole("button", { name: "Ghép máy này" });
  await page.getByLabel("Mã ghép").fill("abcd-efg");
  await expect(submit).toBeDisabled();
  await page.getByLabel("Mã ghép").fill("abcd-efgh");
  await submit.click();
  await expect(page.getByText("Mã sai, đã dùng hoặc quá 10 phút")).toBeVisible();

  await page.getByLabel("Mã ghép").fill(newCode("Pha chế 2").toLowerCase());
  await page.getByLabel("Mã ghép").press("Enter");
  await expect(page).toHaveURL("/kds");
  await expect(page.getByRole("status")).toHaveText(/đơn đang làm$/);
});

test("chạm tên, gõ sai rồi gõ đúng PIN, đổi người thì giỏ còn nguyên (TK-2)", async ({ page }) => {
  await useDevice(page.context(), "dev-pos-b");
  await page.goto("/pos");
  await expect(heading(page, "Ai đang bán?")).toBeVisible();
  await expect(product(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "1", exact: true })).toBeDisabled();

  // Dùng PIN của chủ để thử sai, vì các test khác đang đăng nhập bằng Lan
  await typePin(page, OWNER.name, "999999");
  await expect(page.getByRole("status")).toHaveText(/^Sai PIN, còn \d lần thử\.$/);
  await page.keyboard.type(OWNER.pin);
  await seller(page, OWNER.name);

  await product(page).click();
  await expect(page.getByTestId("total")).toHaveText("29.000 đ");
  await page.getByRole("button", { name: "Đổi người" }).click();
  await expect(heading(page, "Ai đang bán?")).toBeVisible();
  await page.reload();
  await typePin(page, LAN.name, LAN.pin);
  await seller(page, LAN.name);
  await expect(page.getByTestId("total")).toHaveText("29.000 đ");
});

test("bị khóa thì báo giờ thử lại, mất mạng thì báo và thử lại được", async ({ page }) => {
  await useDevice(page.context(), "dev-pos-b");
  await page.route(PIN, (route) =>
    route.fulfill({ status: 429, json: { code: "LOGIN_LOCKED", lockedUntil: "2027-01-05T03:10:00Z" } }),
  );
  await page.goto("/pos");
  await typePin(page, LAN.name, "000000");
  await expect(page.getByRole("status")).toHaveText("Sai quá nhiều lần. Thử lại sau 10:10:00.");

  await page.unroute(PIN);
  await page.route(PIN, (route) => route.abort());
  await page.keyboard.type(LAN.pin);
  await expect(page.getByRole("status")).toHaveText("Không liên lạc được với máy chủ. Thử lại.");
  await page.unroute(PIN);
  await page.keyboard.type(LAN.pin);
  await seller(page, LAN.name);
});

test("mất mạng thì khóa nút đổi người, có giải thích (OF-4c)", async ({ page }) => {
  await useCounter(page.context(), "dev-pos-b");
  await page.goto("/pos");
  await expect(page.getByRole("button", { name: "Đổi người" })).toBeEnabled();
  await page.context().setOffline(true);
  await expect(page.getByRole("button", { name: "Mất mạng, chưa đổi người được" })).toBeDisabled();
});

test("hết phiên lúc thu tiền: đăng nhập lại, giỏ còn nguyên, thu được", async ({ page }) => {
  await useCounter(page.context(), "dev-pos-b");
  await page.goto("/pos");
  await product(page).click();
  await page.context().clearCookies({ name: "bvl_staff" });
  await pay(page);

  await typePin(page, LAN.name, LAN.pin);
  await expect(page.getByRole("alert")).toContainText("Hết phiên đăng nhập");
  await pay(page);
  await expect(page.locator(".slip")).toContainText("Đã lưu");
});

test("người khác đăng nhập ở cửa sổ khác: báo đúng việc phải làm, bấm lại là lưu được", async ({ page }) => {
  await useCounter(page.context(), "dev-pos-b");
  await page.goto("/pos");
  await product(page).click();
  await page.context().request.post("/api/session/pin", { data: { staffId: OWNER.id, pin: OWNER.pin } });
  await pay(page);

  await expect(page.getByRole("alert")).toContainText("Bấm Thu tiền lần nữa để lưu đơn bằng tên người đang đăng nhập");
  await seller(page, OWNER.name);
  await pay(page);
  await expect(page.locator(".slip")).toContainText("Đã lưu");
});

for (const next of [LAN, OWNER])
  test(`mất phản hồi rồi hết phiên: ${next.name} đăng nhập là tự gửi lại, vẫn một đơn, không đòi thu lại (BH-7b)`, async ({
    page,
  }) => {
    await useCounter(page.context(), "dev-pos-b");
    await page.goto("/pos");
    await product(page).click();
    // Server lưu đơn rồi, nhưng phản hồi không về
    const ids: string[] = [];
    await page.route("**/api/orders", async (route) => {
      ids.push(route.request().postDataJSON().id);
      const response = await route.fetch();
      // kds.spec.ts cũng bán ở quầy này nên có thể trùng số gọi. Máy tự đổi số rồi gửi lại
      if (response.status() === 409) return route.fulfill({ response });
      expect(response.status()).toBe(201);
      await route.abort();
    });
    await pay(page);
    await expect(heading(page, "Chưa rõ đơn")).toBeVisible();
    await expect(page.locator(".bar button")).toBeDisabled();
    await page.unroute("**/api/orders");
    await page.context().clearCookies({ name: "bvl_staff" });
    await page.getByRole("button", { name: "Gửi lại" }).click();

    await expect(heading(page, "Ai đang bán?")).toBeVisible();
    await expect(page.getByRole("alert")).toContainText("đã thu tiền còn giữ trên máy này, đừng thu lại");
    const resent = page.waitForResponse("**/api/orders");
    await typePin(page, next.name, next.pin);
    const response = await resent;
    expect([response.status(), response.request().postDataJSON().id]).toEqual([200, ids[0]]);
    await expect(page.locator(".slip")).toContainText("Đã lưu");
  });
