import { expect, test } from "@playwright/test";

test("trang chủ đọc được PostgreSQL qua API, và nối được SignalR khi máy đã đăng ký", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("database")).toHaveText(/^Đã nối, \d{2}:\d{2}:\d{2}$/);
  await expect(page.getByTestId("realtime")).toHaveText("Chưa nối được. Máy này có thể chưa đăng ký");

  await page.goto("/api/dev/devices/dev-kds");
  await expect(page.getByTestId("realtime")).toHaveText("Đã nối");
});
