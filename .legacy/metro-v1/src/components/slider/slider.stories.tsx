import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { Slider } from "./slider.js";

const meta = {
  title: "Forms/Slider",
  component: Slider,
  args: {
    label: "Exposure",
    min: -4,
    max: 4,
    step: 1,
    defaultValue: 0,
    stepLabel: "Step 1 EV",
    formatValue: (value: number) => `${value} EV`,
    onValueChange: fn(),
  },
} satisfies Meta<typeof Slider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const thumb = canvas.getByRole("slider", { name: "Exposure" });
    thumb.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await expect(thumb).toHaveAttribute("aria-valuetext", "2 EV");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(2);
  },
};

export const Percentage: Story = {
  args: {
    label: "Volume",
    min: 0,
    max: 100,
    step: 5,
    defaultValue: 40,
    formatValue: (value: number) => new Intl.NumberFormat("en", { style: "percent" }).format(value / 100),
  },
};
