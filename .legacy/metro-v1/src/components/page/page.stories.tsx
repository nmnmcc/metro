import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { IconButton } from "../icon-button/icon-button.js";
import { Text } from "../text/text.js";
import { Page } from "./page.js";

const meta = {
  title: "Foundation/Page",
  component: Page,
  parameters: { layout: "fullscreen" },
  args: {
    title: "Photo library",
    children: <Text as="p">Page content starts on the 140px baseline.</Text>,
  },
} satisfies Meta<typeof Page>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithBack: Story = {
  args: { title: "River Walk", back: { label: "Back", onBack: fn() } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Back" }));
    await expect(args.back?.onBack).toHaveBeenCalledOnce();
  },
};

export const WithUtilities: Story = {
  args: { utilities: <IconButton icon="settings" label="Settings" /> },
};
