import { expect, test } from "@playwright/test";

test("nhận thiết bị mẫu rồi đọc được menu mẫu qua trang web", async ({ page }) => {
  expect((await page.request.get("/api/menu")).status()).toBe(401);

  await page.goto("/api/dev/devices/dev-pos-a");
  await expect(page).toHaveURL("/");

  const menu = await (await page.request.get("/api/menu")).json();
  expect(menu.categories.map((category: { name: string }) => category.name)).toEqual([
    "Cà phê",
    "Trà",
    "Đá xay",
    "Bánh",
  ]);
});
