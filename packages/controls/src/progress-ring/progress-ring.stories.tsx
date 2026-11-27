import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { ProgressRing } from "./progress-ring.js";

const meta = {
  title: "Controls/Progress/ProgressRing",
  component: ProgressRing,
  args: { "aria-label": "Signing in", size: "medium" },
  argTypes: { size: { control: "inline-radio", options: ["small", "medium", "large"] } },
  parameters: { layout: "padded" },
} satisfies Meta<typeof ProgressRing>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Five dots chase around the circle; exposed as an indeterminate progress bar. */
export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const ring = canvas.getByRole("progressbar", { name: "Signing in" });
    await expect(ring).not.toHaveAttribute("value");
    await expect(canvasElement.querySelectorAll(".metro-progress-ring-dot")).toHaveLength(5);
    await expect(canvasElement.querySelector(".metro-progress-ring")?.getBoundingClientRect().width).toBe(40);
  },
};

export const Small: Story = { args: { size: "small" } };

/** The large size adds a sixth dot. */
export const Large: Story = {
  args: { size: "large" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll(".metro-progress-ring-dot")).toHaveLength(6);
  },
};

/** Inactive: nothing shows and nothing is announced. */
export const Inactive: Story = {
  args: { active: false },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("progressbar")).toBeNull();
  },
};
