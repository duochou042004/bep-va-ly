import { defineConfig } from "@hey-api/openapi-ts";

export default defineConfig({
  input: "openapi.json",
  output: "src/api",
  // Trang và API cùng địa chỉ. Bỏ trống thì công cụ lấy nhầm tên file làm địa chỉ
  plugins: [{ name: "@hey-api/client-fetch", baseUrl: false }, "@hey-api/typescript", "@hey-api/sdk"],
});
