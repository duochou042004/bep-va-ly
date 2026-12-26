import { defineConfig, devices } from "@playwright/test";

// Cổng riêng, để chạy kiểm tra được cả khi pnpm dev đang mở
const api = "http://127.0.0.1:5081";
const web = "http://127.0.0.1:4322";

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  use: { baseURL: web },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  webServer: [
    {
      command: "dotnet run --project src/BepVaLy.Api --no-launch-profile",
      url: `${api}/api/health`,
      env: { ASPNETCORE_URLS: api },
    },
    { command: "pnpm --filter web dev", url: web, env: { API_PORT: "5081", WEB_PORT: "4322" } },
  ],
});
