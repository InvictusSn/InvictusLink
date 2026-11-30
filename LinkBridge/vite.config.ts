import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // Never inline font subsets as data: URLs so strict `font-src 'self'` CSP stays zero-error.
    assetsInlineLimit: 0,
  },
});
