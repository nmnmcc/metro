import { fileURLToPath } from "node:url";

import { defaultClientConditions, defineConfig } from "vite";

export function classicDemoConfig(port: number) {
  const endpoint = { port, strictPort: true };
  return defineConfig({
    base: "./",
    server: endpoint,
    preview: endpoint,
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
