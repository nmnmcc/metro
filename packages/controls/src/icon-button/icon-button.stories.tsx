import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { IconButton } from "./icon-button.js";

const meta = {
  title: "Controls/Buttons/IconButton",
  component: IconButton,
  args: { icon: "add", label: "Add album", onClick: fn() },
  parameters: { layout: "padded" },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A glyph in a round outline with a 48px input area; the label is its accessible name. */
export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Add album" });
    const box = button.getBoundingClientRect();
    await expect(box.width).toBeGreaterThanOrEqual(48);
    await expect(box.height).toBeGreaterThanOrEqual(48);
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledOnce();
    await userEvent.keyboard("{Enter}");
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
};

/** With its label shown under the glyph, as on an app bar. */
export const Labeled: Story = {
  args: { showLabel: true, icon: "share", label: "Share" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Share")).toBeVisible();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Add album" })).toBeDisabled();
  },
};
