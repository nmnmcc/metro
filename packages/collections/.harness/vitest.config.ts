import { fileURLToPath } from "node:url";
import { storybookTest } from "/Users/n/Programming/playground/metro/apps/storybook/node_modules/@storybook/addon-vitest/dist/vitest-plugin/index.js";
import { playwright } from "/Users/n/Programming/playground/metro/apps/storybook/node_modules/@vitest/browser-playwright/dist/index.js";
import { defineConfig } from "/Users/n/Programming/playground/metro/apps/storybook/node_modules/vitest/dist/config.js";

export default defineConfig({
  plugins: [
    {
      name: "harness-resolve",
      enforce: "pre",
      async resolveId(source, _importer, options) {
        if (!source.startsWith("@storybook/") && !source.startsWith("storybook")) return null;
        return this.resolve(source, "/Users/n/Programming/playground/metro/apps/storybook/vitest.config.ts", {
          ...options,
          skipSelf: true,
        });
      },
    },
  ],
  test: {
    projects: [
      {
        extends: true,
        plugins: [storybookTest({ configDir: fileURLToPath(new URL("./.storybook", import.meta.url)) })],
        test: {
          name: "harness",
          root: fileURLToPath(new URL(".", import.meta.url)),
          browser: { enabled: true, headless: true, provider: playwright({}), instances: [{ browser: "chromium" }] },
        },
      },
    ],
  },
});
