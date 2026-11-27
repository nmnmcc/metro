import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { Checkbox } from "./checkbox.js";

const meta = {
  title: "Forms/Checkbox",
  component: Checkbox,
  args: { label: "Include location", name: "location", disabled: false, onCheckedChange: fn() },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const checkbox = canvas.getByRole("checkbox", { name: "Include location" });
    await expect(checkbox).not.toBeChecked();
    await userEvent.click(canvas.getByText("Include location"));
    await expect(checkbox).toBeChecked();
    await expect(args.onCheckedChange).toHaveBeenCalledWith(expect.objectContaining({ checked: true }));
  },
};

export const Checked: Story = { args: { defaultChecked: true } };

export const Indeterminate: Story = {
  args: { label: "Use mixed selection", defaultChecked: "indeterminate" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox")).toHaveProperty("indeterminate", true);
  },
};

export const Disabled: Story = { args: { disabled: true, defaultChecked: true } };
