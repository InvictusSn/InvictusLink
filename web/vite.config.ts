import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "./",
  server: {
    port: 5174,
    proxy: {
      "/health": "http://127.0.0.1:3003",
      "/auth": "http://127.0.0.1:3003",
      "/tasks": "http://127.0.0.1:3003",
      "/api": "http://127.0.0.1:3003",
      "/admin": "http://127.0.0.1:3003",
      "/qr": "http://127.0.0.1:3003",
      "/download": "http://127.0.0.1:3003",
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // Keep fonts as real files served from 'self' for strict `font-src 'self'` CSP.
    assetsInlineLimit: 0,
  },
});
