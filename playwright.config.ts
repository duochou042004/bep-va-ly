import { defineConfig, devices } from "@playwright/test";

// Cổng riêng, để chạy kiểm tra được cả khi pnpm dev đang mở
const api = "http://127.0.0.1:5081";
const web = "http://127.0.0.1:4322";
// Database riêng, không đụng database dev "bvl"
const database = process.env.ConnectionStrings__Default?.replace("Database=bvl;", "Database=bvl_e2e;");
if (!database?.includes("Database=bvl_e2e;")) throw new Error("Chạy bằng pnpm check, để có kết nối database");

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  use: { baseURL: web },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  webServer: [
    {
      command: "pnpm db:prepare && dotnet run --project src/BepVaLy.Api --no-launch-profile --no-build",
      url: `${api}/api/health`,
      env: {
        ASPNETCORE_URLS: api,
        ASPNETCORE_ENVIRONMENT: "Development",
        ConnectionStrings__Default: database,
      },
    },
    { command: "pnpm --filter web dev", url: web, env: { API_PORT: "5081", WEB_PORT: "4322" } },
  ],
});
