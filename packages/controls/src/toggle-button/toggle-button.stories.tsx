import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { ToggleButton } from "./toggle-button.js";

const meta = {
  title: "Controls/Buttons/ToggleButton",
  component: ToggleButton,
  args: { children: "Shuffle", onPressedChange: fn() },
  parameters: { layout: "padded" },
} satisfies Meta<typeof ToggleButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Pressing toggles the filled (accent) state, exposed as `aria-pressed`. */
export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Shuffle" });
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(args.onPressedChange).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard(" ");
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(args.onPressedChange).toHaveBeenLastCalledWith(false);
  },
};

export const Pressed: Story = {
  args: { defaultPressed: true, children: "Repeat" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Repeat" })).toHaveAttribute("aria-pressed", "true");
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Shuffle" })).toBeDisabled();
  },
};
