import { fileURLToPath } from "node:url";

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const channel = process.env["METRO_BROWSER_CHANNEL"];

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          root: fileURLToPath(new URL("../..", import.meta.url)),
          include: ["packages/*/src/**/*.test.{ts,tsx}"],
          environment: "node",
        },
      },
      {
        extends: true,
        plugins: [storybookTest({ configDir: fileURLToPath(new URL("./.storybook", import.meta.url)) })],
        test: {
          name: "storybook",
          // Stories measure real motion and gestures; running files one at a time per browser keeps frame timing
          // representative instead of starving animation frames under load.
          fileParallelism: false,
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(channel ? { launchOptions: { channel } } : {}),
            instances: [
              {
                browser: "chromium",
                // Chromium 159 crashes a framed document that starts a view transition while an animation runs on
                // the compositor thread. Stories run inside the test iframe, so keep animations on the main thread.
                provider: playwright({
                  launchOptions: { args: ["--disable-threaded-animation"], ...(channel ? { channel } : {}) },
                }),
              },
              { browser: "webkit" },
            ],
          },
        },
      },
    ],
  },
});
