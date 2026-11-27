import { defaultClientConditions, defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: { port: 5174 },
  resolve: {
    conditions: ["@nmnmcc/source", ...defaultClientConditions],
  },
  build: {
    rolldownOptions: {
      onLog(level, log, handler) {
        if (log.code === "MODULE_LEVEL_DIRECTIVE" && log.message.includes('"use client"')) return;
        handler(level, log);
      },
    },
  },
});
