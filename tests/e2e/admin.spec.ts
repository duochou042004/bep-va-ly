import { createHmac } from "node:crypto";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { runCommand, typePin, useDevice } from "./devices.ts";

const EMAIL = "chu@example.test";
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const row = (page: Page, name: string) => page.getByRole("listitem").filter({ has: heading(page, name) });

// Ứng dụng xác thực trên điện thoại của chủ
let access = { password: "", secret: "" };
function totp(step: number) {
  const bits = [...access.secret]
    .map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0"))
    .join("");
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => Number.parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", key).update(counter).digest();
  const number = mac.readUInt32BE((mac.at(-1) ?? 0) & 15) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, "0");
}
// Mã không dùng lại được, nên lần đăng nhập sau phải lấy bước lớn hơn
let step = 0;

const signIn = async (page: Page, password: string, code: string) => {
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByLabel("Mã xác thực").fill(code);
  await button(page, "Đăng nhập").click();
};

let cookies: Awaited<ReturnType<BrowserContext["cookies"]>> = [];
test.beforeAll(async ({ browser }) => {
  const output = runCommand("owner", EMAIL);
  access = {
    password: /^Mật khẩu: (\S+)$/m.exec(output)?.[1] ?? "",
    secret: /^Khóa xác thực: (\S+)$/m.exec(output)?.[1] ?? "",
  };
  step = Math.floor(Date.now() / 30_000);
  const context = await browser.newContext();
  const response = await context.request.post("http://127.0.0.1:4322/api/admin/session", {
    data: { email: EMAIL, password: access.password, totpCode: totp(step) },
  });
  expect(response.status()).toBe(204);
  cookies = await context.cookies();
  await context.close();
});
test.use({ viewport: { width: 390, height: 844 } });
// Máy khác của quán, mở cạnh điện thoại của chủ
const SHOP = { viewport: { width: 1366, height: 768 } };

const openAdmin = async (page: Page) => {
  await page.context().addCookies(cookies);
  await page.goto("/admin");
  await expect(heading(page, "Quản trị")).toBeVisible();
};

test("vào bằng mật khẩu và mã xác thực, sai thì báo, thoát được (TK-3)", async ({ page }) => {
  await page.goto("/admin");
  await expect(heading(page, "Đăng nhập quản trị")).toBeVisible();
  await signIn(page, "sai", totp(step + 1));
  await expect(page.getByRole("alert")).toContainText("Sai email, mật khẩu hoặc mã xác thực");
  await expect(page.getByLabel("Mã xác thực")).toHaveValue("");

  await signIn(page, access.password, totp(step + 1));
  await expect(heading(page, "Quản trị")).toBeVisible();
  await expect(heading(page, "Quầy A")).toBeVisible();
  await button(page, "Thoát").click();
  await expect(heading(page, "Đăng nhập quản trị")).toBeVisible();
  await page.reload();
  await expect(heading(page, "Đăng nhập quản trị")).toBeVisible();
});

test("PIN của chủ không mở được trang quản trị (TK-2)", async ({ page }) => {
  await page.setViewportSize(SHOP.viewport);
  await useDevice(page.context(), "dev-pos-b");
  await page.goto("/pos");
  await typePin(page, "Chủ", "111111");
  await expect(page.locator(".bar")).toContainText("Ca của Chủ");
  await page.goto("/admin");
  await expect(heading(page, "Đăng nhập quản trị")).toBeVisible();
});

test("thêm máy, ghép, rồi thu hồi khi máy đang mở: máy đó biết ngay (TK-1)", async ({ page, browser }) => {
  const name = `Pha chế ${Date.now()}`;
  await openAdmin(page);
  await button(page, "Thêm máy").click();
  await page.getByLabel("Tên máy").fill(name);
  await button(page, "Pha chế").and(page.locator("[aria-pressed]")).click();
  await button(page, "Thêm và lấy mã").click();
  const code = (await row(page, name).getByRole("status").locator("strong").textContent()) ?? "";
  await expect(row(page, name)).toContainText("Chưa ghép");

  const kitchen = await (await browser.newContext(SHOP)).newPage();
  await kitchen.goto("/kds");
  await kitchen.getByLabel("Mã ghép").fill(code);
  await kitchen.getByLabel("Mã ghép").press("Enter");
  await expect(kitchen.getByRole("status")).toHaveText(/đơn đang làm$/);
  // Trang quản trị tự biết máy đã ghép
  await expect(row(page, name)).toContainText("Ghép ngày", { timeout: 8000 });
  await expect(row(page, name).getByRole("status")).toBeHidden();

  await row(page, name)
    .getByRole("button", { name: /^Thu hồi…/ })
    .click();
  await button(page, "Giữ lại").click();
  await row(page, name)
    .getByRole("button", { name: /^Thu hồi…/ })
    .click();
  await button(page, `Thu hồi ${name}`).click();
  await expect(row(page, name)).toBeHidden();
  // KDS hỏi lại mỗi 15 giây. Biết trong 5 giây nghĩa là hub đã bị ngắt
  await expect(heading(kitchen, "Máy này chưa được đăng ký")).toBeVisible({ timeout: 5000 });
  await kitchen.context().close();
});

test("thêm người, đổi PIN thì máy bán hàng đòi đăng nhập lại, cho nghỉ thì mất tên (TK-2)", async ({
  page,
  browser,
}) => {
  const name = `Hoa ${Date.now()}`;
  await openAdmin(page);
  await button(page, "Nhân viên").click();
  await button(page, "Thêm nhân viên").click();
  await page.getByLabel("Tên").fill(name);
  await page.getByLabel("PIN", { exact: true }).fill("12345");
  await expect(button(page, "Lưu")).toBeDisabled();
  await page.getByLabel("PIN", { exact: true }).fill("123456");
  await button(page, "Lưu").click();
  await expect(row(page, name)).toContainText("Nhân viên");

  const context = await browser.newContext(SHOP);
  await useDevice(context, "dev-pos-b");
  const pos = await context.newPage();
  await pos.goto("/pos");
  await typePin(pos, name, "123456");
  await expect(pos.locator(".bar")).toContainText(`Ca của ${name}`);

  await row(page, name).getByRole("button", { name: /^Sửa/ }).click();
  await page.getByLabel("PIN mới").fill("654321");
  await button(page, "Lưu").click();
  await expect(page.getByLabel("PIN mới")).toBeHidden();
  await pos.reload();
  await expect(heading(pos, "Ai đang bán?")).toBeVisible();
  await typePin(pos, name, "654321");
  await expect(pos.locator(".bar")).toContainText(`Ca của ${name}`);

  await row(page, name)
    .getByRole("button", { name: /^Cho nghỉ/ })
    .click();
  await expect(row(page, name)).toContainText("Đã nghỉ");
  await pos.reload();
  await expect(heading(pos, "Ai đang bán?")).toBeVisible();
  await expect(button(pos, name)).toBeHidden();
  await context.close();
});

test("đang tải, không có máy, mất mạng, hết phiên", async ({ page }) => {
  const ME = [{ id: "1", name: "Chủ", role: "owner", isActive: true }];
  let answer = () => {};
  const wait = new Promise<void>((done) => {
    answer = done;
  });
  const staff = () => page.route("**/api/staff", (route) => route.fulfill({ json: ME }));
  await staff();
  await page.route("**/api/devices", async (route) => {
    await wait;
    await route.fulfill({ json: [] });
  });
  await page.goto("/admin");
  await expect(page.getByText("Đang tải…")).toBeVisible();
  answer();
  await expect(page.getByText("Chưa có máy nào")).toBeVisible();

  await page.unroute("**/api/staff");
  await page.context().setOffline(true);
  await expect(page.getByText("Mất mạng, chưa sửa được")).toBeVisible();
  await expect(button(page, "Thêm máy")).toBeDisabled();
  await staff();
  await page.context().setOffline(false);
  await expect(button(page, "Thêm máy")).toBeEnabled();

  // Server lưu rồi mà phản hồi không về: không được nói là chưa lưu
  await page.route("**/api/devices", (route) =>
    route.request().method() === "POST" ? route.abort() : route.fulfill({ json: [] }),
  );
  await button(page, "Thêm máy").click();
  await page.getByLabel("Tên máy").fill("TV");
  await button(page, "Thêm và lấy mã").click();
  await expect(page.getByRole("alert")).toContainText("chưa rõ đã lưu chưa");
  await expect(page.getByLabel("Tên máy")).toHaveValue("TV");

  await page.unroute("**/api/devices");
  await button(page, "Thêm và lấy mã").click();
  await expect(heading(page, "Đăng nhập quản trị")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("Hết phiên quản trị");

  await page.route("**/api/devices", (route) => route.abort());
  await page.reload();
  await expect(heading(page, "Không liên lạc được với máy chủ")).toBeVisible();
  await page.unroute("**/api/devices");
  await button(page, "Thử lại").click();
  await expect(heading(page, "Đăng nhập quản trị")).toBeVisible();
});
