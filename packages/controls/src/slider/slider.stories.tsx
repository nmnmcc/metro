import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { Slider } from "./slider.js";

const meta = {
  title: "Controls/Range/Slider",
  component: Slider,
  args: { label: "Volume", defaultValue: 30, onValueChange: fn(), onValueCommit: fn() },
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ maxInlineSize: "20rem", paddingBlockStart: "2.5rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Slider>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Arrow keys step by 1, Page Up by 10, Home/End jump; the value bubble shows above the thumb meanwhile. */
export const Default: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const thumb = canvas.getByRole("slider", { name: "Volume" });
    await expect(thumb).toHaveValue("30");
    thumb.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(thumb).toHaveValue("31");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(31);
    const bubble = canvasElement.querySelector(".metro-slider-tooltip");
    await expect(bubble).toHaveTextContent("31");
    const bubbleBox = bubble?.getBoundingClientRect();
    await expect(bubbleBox?.bottom ?? 0).toBeLessThanOrEqual(
      thumb.closest(".metro-slider-thumb")?.getBoundingClientRect().top ?? 0,
    );
    await userEvent.keyboard("{PageUp}");
    await expect(thumb).toHaveValue("41");
    await userEvent.keyboard("{End}");
    await expect(thumb).toHaveValue("100");
    await userEvent.keyboard("{Home}");
    await expect(thumb).toHaveValue("0");
    await waitFor(() => expect(canvasElement.querySelector(".metro-slider-tooltip")).not.toBeVisible(), {
      timeout: 2000,
    });
  },
};

/** A click on the track moves the thumb there and commits. */
export const Pointer: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const control = canvasElement.querySelector<HTMLElement>(".metro-slider-control");
    if (!control) throw new Error("No control");
    const box = control.getBoundingClientRect();
    await userEvent.pointer([
      {
        keys: "[MouseLeft>]",
        target: control,
        coords: { clientX: box.left + box.width * 0.75, clientY: box.top + 20 },
      },
      { keys: "[/MouseLeft]" },
    ]);
    const value = canvas.getByRole<HTMLInputElement>("slider", { name: "Volume" }).valueAsNumber;
    await expect(value).toBeGreaterThan(65);
    await expect(value).toBeLessThan(85);
    await waitFor(() => expect(args.onValueCommit).toHaveBeenCalled());
  },
};

/** Steps of 5 with tick marks every 25, and a formatted value. */
export const StepsAndTicks: Story = {
  args: {
    label: "Brightness",
    step: 5,
    tickInterval: 25,
    ticks: "after",
    defaultValue: 50,
    formatValue: (value) => `${value}%`,
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const thumb = canvas.getByRole("slider", { name: "Brightness" });
    await expect(canvasElement.querySelectorAll(".metro-slider-tick")).toHaveLength(5);
    thumb.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(thumb).toHaveValue("45");
    await expect(thumb).toHaveAttribute("aria-valuetext", "45%");
  },
};

/** Tick marks closer than 20px are dropped. */
export const DenseTicks: Story = {
  args: { label: "Precision", tickInterval: 1, ticks: "both" },
  play: async ({ canvasElement }) => {
    const ticks = canvasElement.querySelectorAll(".metro-slider-ticks[data-side='before'] .metro-slider-tick");
    await expect(ticks.length).toBeGreaterThan(2);
    await expect(ticks.length).toBeLessThan(20);
  },
};

export const Vertical: Story = {
  args: { orientation: "vertical", label: "Level" },
  play: async ({ canvas, userEvent }) => {
    const thumb = canvas.getByRole("slider", { name: "Level" });
    await expect(thumb).toHaveAttribute("aria-orientation", "vertical");
    thumb.focus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(thumb).toHaveValue("31");
  },
};

/** Phone: a thick track with the accent fill, no visible thumb and no value bubble. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    canvas.getByRole("slider", { name: "Volume" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvasElement.querySelector(".metro-slider-tooltip")).toBeNull();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("slider", { name: "Volume" })).toBeDisabled();
  },
};

export const ReversedVertical: Story = {
  args: { orientation: "vertical", reversed: true, label: "Reversed level" },
  play: async ({ canvas, userEvent }) => {
    const slider = canvas.getByRole("slider", { name: "Reversed level" });
    const thumb = slider.closest(".metro-slider-thumb");
    const first = thumb?.getBoundingClientRect().top ?? 0;
    slider.focus();
    await userEvent.keyboard("{ArrowUp}{PageUp}");
    await expect(slider).toHaveValue("41");
    await expect(thumb?.getBoundingClientRect().top ?? 0).toBeGreaterThan(first);
  },
};
