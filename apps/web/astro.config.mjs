import react from "@astrojs/react";
import { defineConfig } from "astro/config";

const api = `http://127.0.0.1:${process.env.API_PORT}`;

export default defineConfig({
  integrations: [react()],
  server: { host: "127.0.0.1", port: Number(process.env.WEB_PORT) || undefined },
  devToolbar: { enabled: false },
  vite: {
    server: {
      strictPort: true,
      proxy: { "/api": api, "/hubs": { target: api, ws: true } },
    },
  },
});
