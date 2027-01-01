import { execFileSync } from "node:child_process";
import type { BrowserContext, Page } from "@playwright/test";

// Người và PIN của dữ liệu mẫu (src/BepVaLy.Api/Data/seed.sql)
export const LAN = { id: "0198c000-0000-7000-8000-000000000002", name: "Lan", pin: "222222" };
export const OWNER = { id: "0198c000-0000-7000-8000-000000000001", name: "Chủ", pin: "111111" };

type Sample = "dev-pos-a" | "dev-pos-b" | "dev-kds" | "dev-display";

// Gắn thẳng cookie của máy mẫu, không ghép lại trong từng test. Ghép thật thì mã của máy mẫu đổi, hỏng test khác
export const useDevice = (context: BrowserContext, token: Sample) =>
  context.addCookies([{ name: "bvl_device", value: token, domain: "127.0.0.1", path: "/", httpOnly: true }]);

// Máy bán hàng có Lan đang đăng nhập
export async function useCounter(context: BrowserContext, token: "dev-pos-a" | "dev-pos-b") {
  await useDevice(context, token);
  const response = await context.request.post("http://127.0.0.1:4322/api/session/pin", {
    data: { staffId: LAN.id, pin: LAN.pin },
  });
  if (!response.ok()) throw new Error(`Lan không đăng nhập được: ${await response.text()}`);
}

export async function typePin(page: Page, name: string, pin: string) {
  await page.getByRole("button", { name, exact: true }).click();
  for (const digit of pin) await page.getByRole("button", { name: digit, exact: true }).click();
}

// Đúng lệnh trong README.md, trên database bvl_e2e
export const runCommand = (...args: string[]) =>
  execFileSync("dotnet", ["run", "--project", "src/BepVaLy.Api", "--no-launch-profile", "--no-build", "--", ...args], {
    encoding: "utf8",
    env: {
      ...process.env,
      ConnectionStrings__Default: process.env.ConnectionStrings__Default?.replace("Database=bvl;", "Database=bvl_e2e;"),
    },
  });
