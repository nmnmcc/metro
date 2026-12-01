import { fileURLToPath } from "node:url";

import { defaultClientConditions, defineConfig } from "vite";

export function classicDemoConfig(port: number) {
  return defineConfig({
    base: "./",
    server: { port },
    resolve: {
      conditions: ["@nmnmcc/source", ...defaultClientConditions],
      alias: { "@metro-demo/photos": fileURLToPath(new URL("./photos.ts", import.meta.url)) },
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
}
