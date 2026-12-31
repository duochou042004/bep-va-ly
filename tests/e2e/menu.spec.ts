import { expect, test } from "@playwright/test";
import { useCounter } from "./devices.ts";

test("máy lạ bị từ chối, máy đã đăng ký đọc được menu mẫu qua trang web", async ({ page }) => {
  expect((await page.request.get("/api/menu")).status()).toBe(401);

  await useCounter(page.context(), "dev-pos-a");
  const menu = await (await page.request.get("/api/menu")).json();
  expect(menu.categories.map((category: { name: string }) => category.name)).toEqual([
    "Cà phê",
    "Trà",
    "Đá xay",
    "Bánh",
  ]);
});
