import { fileURLToPath } from "node:url";

import { storybookTest } from "../../../apps/storybook/node_modules/@storybook/addon-vitest/dist/vitest-plugin/index.js";
import { playwright } from "../../../apps/storybook/node_modules/@vitest/browser-playwright/dist/index.js";
import { defineConfig } from "../../../apps/storybook/node_modules/vitest/dist/config.js";

const storybookConfig = fileURLToPath(new URL("../../../apps/storybook/vitest.config.ts", import.meta.url));

export default defineConfig({
  plugins: [
    {
      name: "harness-resolve",
      enforce: "pre",
      // Storybook packages are installed only in apps/storybook, so resolve them from there.
      resolveId(source, _importer, options) {
        if (!source.startsWith("@storybook/") && !source.startsWith("storybook")) return null;
        return this.resolve(source, storybookConfig, { ...options, skipSelf: true });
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
