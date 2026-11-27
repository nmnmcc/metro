import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { Checkbox } from "./checkbox.js";

const meta = {
  title: "Controls/Choices/Checkbox",
  component: Checkbox,
  args: { label: "Include videos", onCheckedChange: fn() },
  parameters: { layout: "padded" },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A click on the label or Space toggles it. */
export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const box = canvas.getByRole("checkbox", { name: "Include videos" });
    await expect(box).not.toBeChecked();
    await userEvent.click(canvas.getByText("Include videos"));
    await expect(box).toBeChecked();
    await expect(args.onCheckedChange).toHaveBeenCalledWith(expect.objectContaining({ checked: true }));
    await userEvent.keyboard(" ");
    await expect(box).not.toBeChecked();
  },
};

export const Checked: Story = {
  args: { defaultChecked: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox", { name: "Include videos" })).toBeChecked();
  },
};

/** The mixed state of a parent whose items are only partly selected (METRO.md §6.1). */
export const Indeterminate: Story = {
  args: { label: "All photos", defaultChecked: "indeterminate" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox", { name: "All photos" })).toBePartiallyChecked();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox", { name: "Include videos" })).toBeDisabled();
  },
};
