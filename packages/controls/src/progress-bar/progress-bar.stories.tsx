import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { ProgressBar } from "./progress-bar.js";

const meta = {
  title: "Controls/Progress/ProgressBar",
  component: ProgressBar,
  args: { "aria-label": "Uploading photos", value: 40 },
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ maxInlineSize: "30rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ProgressBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Determinate: a solid accent fill over the track, exposed with its value. */
export const Determinate: Story = {
  play: async ({ canvas, canvasElement }) => {
    const bar = canvas.getByRole("progressbar", { name: "Uploading photos" });
    await expect(bar).toHaveAttribute("value", "40");
    await expect(bar).toHaveAttribute("aria-valuetext", "40%");
    const fill = canvasElement.querySelector(".metro-progress-bar-indicator")?.getBoundingClientRect();
    await waitFor(() => expect((fill?.width ?? 0) / bar.getBoundingClientRect().width).toBeCloseTo(0.4, 1));
  },
};

/** Indeterminate: five dots run across, staggered (still with reduced motion). */
export const Indeterminate: Story = {
  args: { indeterminate: true },
  play: async ({ canvas, canvasElement }) => {
    const bar = canvas.getByRole("progressbar", { name: "Uploading photos" });
    await expect(bar).not.toHaveAttribute("value");
    const dots = canvasElement.querySelectorAll(".metro-progress-bar-dot");
    await expect(dots).toHaveLength(5);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await waitFor(() => {
        const tracks = dots[4]?.getAnimations() ?? [];
        expect(tracks.map((track) => track.effect?.getTiming().duration)).toEqual([3917, 3917]);
      });
    }
  },
};

/** Paused: the fill dims to half opacity. */
export const Paused: Story = {
  args: { paused: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "Paused, 40%");
    const fill = canvasElement.querySelector(".metro-progress-bar-indicator");
    await waitFor(() => expect(getComputedStyle(fill ?? document.body).opacity).toBe("0.5"));
  },
};

/** Error: the fill is hidden; nearby text says what went wrong. */
export const ErrorState: Story = {
  args: { error: true, "aria-describedby": "upload-error" },
  render: (args) => (
    <>
      <ProgressBar {...args} />
      <p id="upload-error" style={{ color: "var(--metro-error)" }}>
        The upload stopped. Check the connection and try again.
      </p>
    </>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "Error");
  },
};

export const Phone: Story = { args: { indeterminate: true }, parameters: { platform: "phone" } };
