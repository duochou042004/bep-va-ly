import { expect, test } from "@playwright/test";

test("trang web đọc được PostgreSQL qua API và nhận tin SignalR", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("database")).toHaveText(/^Đã nối, \d{2}:\d{2}:\d{2}$/);
  await expect(page.getByTestId("realtime")).toHaveText("Xin chào từ máy chủ");
});
