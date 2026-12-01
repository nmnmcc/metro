import { fileURLToPath } from "node:url";

import { defaultClientConditions, defineConfig } from "vite";

const workspace = (path: string): string => fileURLToPath(new URL(`../../${path}`, import.meta.url));

export default defineConfig({
  base: "./",
  appType: "mpa",
  server: { port: 5175, strictPort: true },
  preview: { port: 5175, strictPort: true },
  resolve: {
    conditions: ["@nmnmcc/source", ...defaultClientConditions],
    alias: [{ find: /^@metro-demo\/photos$/u, replacement: workspace("apps/shared/photos.ts") }],
  },
  build: {
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      onLog(level, log, handler) {
        if (log.code === "MODULE_LEVEL_DIRECTIVE" && log.message.includes('"use client"')) return;
        handler(level, log);
      },
    },
  },
});
