import type { StorybookConfig } from "@storybook/react-vite";

import { demoApps } from "./demo-apps.js";

const config: StorybookConfig = {
  framework: "@storybook/react-vite",
  stories: [
    "../stories/*.stories.tsx",
    "../../../packages/*/src/**/*.mdx",
    "../../../packages/*/src/**/*.stories.@(ts|tsx)",
  ],
  staticDirs: Object.keys(demoApps).map((app) => ({ from: `../../${app}/dist`, to: `/demos/${app}` })),
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y", "@storybook/addon-vitest"],
  typescript: { reactDocgen: "react-docgen" },
  core: { disableTelemetry: true },
  viteFinal: (vite) => ({
    ...vite,
    build: {
      ...vite.build,
      rolldownOptions: {
        ...vite.build?.rolldownOptions,
        onLog(level, log, handler) {
          // React Server Components use this directive. The Storybook bundle runs in the browser.
          if (log.code === "MODULE_LEVEL_DIRECTIVE" && log.message.includes('"use client"')) return;
          handler(level, log);
        },
      },
    },
  }),
};

export default config;
