import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  framework: "/Users/n/Programming/playground/metro/apps/storybook/node_modules/@storybook/react-vite",
  stories: ["../../src/**/*.stories.@(ts|tsx)"],
  addons: ["/Users/n/Programming/playground/metro/apps/storybook/node_modules/@storybook/addon-a11y", "/Users/n/Programming/playground/metro/apps/storybook/node_modules/@storybook/addon-vitest"],
  core: { disableTelemetry: true },
};

export default config;
