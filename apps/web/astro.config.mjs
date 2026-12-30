import react from "@astrojs/react";
import { defineConfig } from "astro/config";

const api = `http://127.0.0.1:${process.env.API_PORT}`;

export default defineConfig({
  integrations: [react()],
  // WEB_HOST=0.0.0.0 chỉ cho buổi thử tại quán, xem README.md
  server: { host: process.env.WEB_HOST || "127.0.0.1", port: Number(process.env.WEB_PORT) || undefined },
  devToolbar: { enabled: false },
  vite: {
    server: {
      strictPort: true,
      proxy: { "/api": api, "/hubs": { target: api, ws: true } },
    },
  },
});
