import { defaultClientConditions, defineConfig } from "vite";

export default defineConfig({
  base: "./",
  resolve: {
    // Resolve workspace packages to their TypeScript sources for instant HMR without a prior build.
    conditions: ["@nmnmcc/source", ...defaultClientConditions],
  },
  build: {
    rolldownOptions: {
      onLog(level, log, handler) {
        // The demo is a browser-only app; the library keeps its client directive for RSC consumers.
        if (log.code === "MODULE_LEVEL_DIRECTIVE" && log.message.includes('"use client"')) return;
        handler(level, log);
      },
      output: {
        codeSplitting: {
          groups: [{ name: "react", test: /\/node_modules\/(react(?:-dom)?|scheduler)\// }],
        },
      },
    },
  },
});
