import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import path from "node:path";
export default defineConfig({
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  server: { host: "0.0.0.0", port: 3000, allowedHosts: [".e2b.app", "localhost"] },
  preview: { host: "0.0.0.0", port: 3000, allowedHosts: [".e2b.app", "localhost"] },
  build: { chunkSizeWarningLimit: 1400 },
});
