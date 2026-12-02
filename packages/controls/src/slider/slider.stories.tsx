import type { Meta, StoryObj } from "@storybook/react-vite";
import { createAgent } from "@ui-sdk/react/agent";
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
    const bubble = canvasElement.querySelector(".metro-slider-tooltip");
    await expect(bubble).not.toBeVisible();
    await userEvent.click(canvas.getByText("Volume", { exact: true }));
    await expect(thumb).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(thumb).toHaveValue("31");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(31);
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
    await waitFor(() => expect(canvasElement.querySelectorAll(".metro-slider-tick")).toHaveLength(5));
    thumb.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(thumb).toHaveValue("45");
    await expect(thumb).toHaveAttribute("aria-valuetext", "45%");
  },
};

/** Tick marks closer than 20 px are dropped. */
export const DenseTicks: Story = {
  args: { label: "Precision", tickInterval: 1, ticks: "both" },
  play: async ({ canvasElement }) => {
    const ticks = (): number =>
      canvasElement.querySelectorAll(".metro-slider-ticks[data-side='before'] .metro-slider-tick").length;
    await waitFor(() => expect(ticks()).toBeGreaterThan(2));
    await expect(ticks()).toBeLessThan(20);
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

/** Grabbing the edge of the thumb leaves the value in place until it moves. */
export const ReversedThumbDrag: Story = {
  args: { orientation: "vertical", reversed: true, label: "Reversed level" },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const slider = canvas.getByRole("slider", { name: "Reversed level" });
    const thumb = slider.closest<HTMLElement>(".metro-slider-thumb");
    const rail = canvasElement.querySelector(".metro-slider-track");
    if (!thumb || !rail) throw new Error("Missing slider thumb or track");
    const box = thumb.getBoundingClientRect();
    const clientX = box.left + box.width / 2;
    const clientY = box.top + box.height / 2 + 15;
    const travel = rail.getBoundingClientRect().height * 0.2;
    const bubble = canvasElement.querySelector(".metro-slider-tooltip");

    await userEvent.pointer({ keys: "[MouseLeft>]", target: thumb, coords: { clientX, clientY } });
    await expect(slider).toHaveValue("30");
    await expect(args.onValueChange).not.toHaveBeenCalled();
    await expect(bubble).toBeVisible();
    await userEvent.pointer({ target: thumb, coords: { clientX, clientY: clientY + travel } });
    await expect(slider).toHaveValue("50");
    await expect(args.onValueCommit).not.toHaveBeenCalled();
    await userEvent.pointer({ keys: "[/MouseLeft]" });
    await expect(args.onValueCommit).toHaveBeenCalledOnce();
    await expect(args.onValueCommit).toHaveBeenCalledWith(50);
    await expect(bubble).not.toBeVisible();
  },
};

/** The right-to-left track runs from its inline start and mirrors its arrow keys. */
export const RightToLeft: Story = {
  globals: { locale: "ar" },
  play: async ({ canvas, userEvent }) => {
    const slider = canvas.getByRole("slider", { name: "Volume" });
    const thumb = slider.closest(".metro-slider-thumb");
    if (!thumb) throw new Error("Missing slider thumb");
    const start = thumb.getBoundingClientRect().left;
    slider.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(slider).toHaveValue("31");
    await expect(thumb.getBoundingClientRect().left).toBeLessThan(start);
  },
};

export const RightToLeftReversed: Story = {
  args: { reversed: true },
  globals: { locale: "ar" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const slider = canvas.getByRole("slider", { name: "Volume" });
    const thumb = slider.closest(".metro-slider-thumb");
    const tip = canvasElement.querySelector(".metro-slider-tooltip");
    if (!thumb || !tip) throw new Error("Missing slider thumb or tooltip");
    const start = thumb.getBoundingClientRect().left;
    slider.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(slider).toHaveValue("31");
    await expect(tip).toBeVisible();
    const gripBox = thumb.getBoundingClientRect();
    const tipBox = tip.getBoundingClientRect();
    await expect(gripBox.left).toBeGreaterThan(start);
    await expect(Math.abs(gripBox.left + gripBox.width / 2 - (tipBox.left + tipBox.width / 2))).toBeLessThan(1);
  },
};

const agent = createAgent();

/** Slider names, values, read-only state and reset work through an associated form. */
export const Form: Story = {
  args: { id: "speaker-volume", name: "volume", form: "audio-preferences" },
  render: (args) => (
    <>
      <Slider {...args} required aria-describedby="volume-description" />
      <p id="volume-description">Sets the initial volume for new tracks.</p>
      <form id="audio-preferences" aria-label="Audio preferences">
        <p id="balance-label">Balance</p>
        <Slider aria-labelledby="balance-label" name="balance" defaultValue={40} readOnly />
        <fieldset disabled>
          <legend>Unavailable</legend>
          <Slider label="Effects" name="effects" defaultValue={10} />
        </fieldset>
        <button type="reset">Reset preferences</button>
      </form>
    </>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const slider = canvas.getByRole("slider", { name: "Volume" });
    const balance = canvas.getByRole("slider", { name: "Balance" });
    const form = canvas.getByRole<HTMLFormElement>("form", { name: "Audio preferences" });
    await expect(slider).toHaveAccessibleDescription("Sets the initial volume for new tracks.");
    await expect(slider.closest(".metro-slider")).toHaveAttribute("data-required");
    await expect(canvas.getByRole("slider", { name: "Effects" })).toBeDisabled();
    await expect(balance).toHaveAttribute("aria-readonly", "true");
    balance.focus();
    await userEvent.keyboard("{End}");
    await expect(balance).toHaveValue("40");

    const control = agent.snapshot().find((entry) => !entry.offPage && entry.label === "Volume");
    await expect(control?.component).toBe("slider");
    await expect(control?.actions).toContain("setValue");
    const result = await agent.act({ steps: [{ ref: "Volume", action: "setValue", args: [65] }] });
    await expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => expect(slider).toHaveValue("65"));
    await expect(args.onValueChange).toHaveBeenLastCalledWith(65);
    await expect(Object.fromEntries(new FormData(form))).toEqual({ volume: "65", balance: "40" });

    await userEvent.click(canvas.getByRole("button", { name: "Reset preferences" }));
    await waitFor(() => expect(slider).toHaveValue("30"));
    await expect(Object.fromEntries(new FormData(form))).toEqual({ volume: "30", balance: "40" });
  },
};
