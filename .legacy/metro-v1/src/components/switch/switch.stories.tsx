import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { Switch } from "./switch.js";

const meta = {
  title: "Forms/Switch",
  component: Switch,
  args: { label: "Show captions", onLabel: "On", offLabel: "Off", disabled: false, onCheckedChange: fn() },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const control = canvas.getByRole("switch", { name: "Show captions" });
    await expect(control).not.toBeChecked();
    await expect(canvas.getByText("Off")).toBeVisible();
    control.focus();
    await userEvent.keyboard(" ");
    await expect(control).toBeChecked();
    await expect(canvas.getByText("On")).toBeVisible();
    await expect(args.onCheckedChange).toHaveBeenCalledOnce();
  },
};

export const On: Story = { args: { defaultChecked: true } };

export const Disabled: Story = { args: { disabled: true } };
