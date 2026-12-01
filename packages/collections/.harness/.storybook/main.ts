import { fileURLToPath } from "node:url";

import type { StorybookConfig } from "@storybook/react-vite";

/** Storybook packages are installed only in apps/storybook. */
const storybookPackage = (name: string): string =>
  fileURLToPath(new URL(`../../../../apps/storybook/node_modules/${name}`, import.meta.url));

const config: StorybookConfig = {
  framework: storybookPackage("@storybook/react-vite"),
  stories: ["../../src/**/*.stories.@(ts|tsx)"],
  addons: [storybookPackage("@storybook/addon-a11y"), storybookPackage("@storybook/addon-vitest")],
  core: { disableTelemetry: true },
};

export default config;
