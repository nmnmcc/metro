import type { MetroStyle } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, spyOn, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
import { ProgressBar } from "./progress-bar.js";
import type { ProgressBarProps } from "./progress-bar.js";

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
    await expect(getComputedStyle(bar).clipPath).toBe("inset(50%)");
    const track = canvasElement.querySelector(".metro-progress-bar");
    const fill = track?.querySelector(".metro-progress-bar-indicator");
    if (!track || !fill) throw new Error("Missing progress bar drawing");
    await expect(fill.getBoundingClientRect().width / track.getBoundingClientRect().width).toBeCloseTo(0.4, 2);
    await expect(fill.getAnimations()).toHaveLength(0);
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
        const tracks = dots.item(4).getAnimations();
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

/** A paused wait keeps its unknown progress and rests the dots. */
export const PausedIndeterminate: Story = {
  args: { indeterminate: true, paused: true },
  play: async ({ canvas, canvasElement }) => {
    const bar = canvas.getByRole("progressbar", { name: "Uploading photos" });
    await expect(bar).not.toHaveAttribute("value");
    await expect(bar).toHaveAttribute("aria-valuetext", "Paused");
    const dots = canvasElement.querySelector(".metro-progress-bar-dots");
    if (!dots) throw new Error("Missing paused progress dots");
    await expect(getComputedStyle(dots).opacity).toBe("0.5");
    await expect(dots.getAnimations({ subtree: true })).toHaveLength(0);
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

/** A custom range is announced and filled consistently, including invalid or out-of-range values. */
export const CustomRanges: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: "1rem" }}>
      <ProgressBar {...args} aria-label="Transfer buffer" min={-20} max={80} value={10} />
      <ProgressBar {...args} aria-label="Completed transfer" value={Infinity} />
      <ProgressBar {...args} aria-label="Empty range" min={100} max={10} value={33} />
      <ProgressBar {...args} aria-label="Invalid value" value={NaN} />
    </div>
  ),
  play: async ({ canvas }) => {
    const buffer = canvas.getByRole("progressbar", { name: "Transfer buffer" });
    await expect(buffer).toHaveAttribute("value", "30");
    await expect(buffer).toHaveAttribute("max", "100");
    await expect(buffer).toHaveAttribute("aria-valuetext", "30%");
    await expect(canvas.getByRole("progressbar", { name: "Completed transfer" })).toHaveAttribute(
      "aria-valuetext",
      "100%",
    );
    const empty = canvas.getByRole("progressbar", { name: "Empty range" });
    await expect(empty).toHaveAttribute("aria-valuetext", "0%");
    await expect(empty).toHaveAttribute("max", "1");
    await expect(empty).toHaveAttribute("value", "0");
    const invalid = canvas.getByRole("progressbar", { name: "Invalid value" });
    await expect(invalid).toHaveAttribute("value", "0");
    await expect(invalid).toHaveAttribute("aria-valuetext", "0%");
  },
};

function UploadProgress(args: ProgressBarProps): ReactElement {
  const [value, setValue] = useState<number>();
  const timing: MetroStyle = { "--metro-motion": "2s" };
  return (
    <div className="sb-metro-stack">
      <ProgressBar {...args} value={value ?? 15} indeterminate={value === undefined} style={timing} />
      <div className="sb-metro-actions">
        <Button onClick={() => setValue(70)}>Show measured progress</Button>
        <Button onClick={() => setValue(95)}>Advance</Button>
        <Button onClick={() => setValue(20)}>Retry</Button>
      </div>
    </div>
  );
}

/** Measurement takes over directly from the waiting dots. Later updates retarget from the visible fill. */
export const ModeChanges: Story = {
  render: UploadProgress,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const bar = canvas.getByRole("progressbar", { name: "Uploading photos" });
    const track = canvasElement.querySelector(".metro-progress-bar");
    if (!track) throw new Error("Missing progress bar drawing");
    const { width, height } = track.getBoundingClientRect();
    const running = track.getAnimations({ subtree: true });

    await userEvent.click(canvas.getByRole("button", { name: "Show measured progress" }));
    await expect(bar).toBe(canvas.getByRole("progressbar", { name: "Uploading photos" }));
    await expect(bar).toHaveAttribute("aria-valuetext", "70%");
    await expect(track.getBoundingClientRect().height).toBe(height);
    const fill = track.querySelector(".metro-progress-bar-indicator");
    if (!fill) throw new Error("Missing measured fill");
    const ratio = (): number => fill.getBoundingClientRect().width / width;
    await expect(running.every((animation) => animation.playState === "idle")).toBe(true);
    await expect(ratio()).toBeCloseTo(0.7, 2);
    await expect(fill.getAnimations()).toHaveLength(0);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    await userEvent.click(canvas.getByRole("button", { name: "Advance" }));
    const advancing = fill.getAnimations().at(0);
    if (!reduced) {
      if (!advancing) throw new Error("Missing fill transition");
      advancing.pause();
      await advancing.ready;
      advancing.currentTime = 250;
      await expect(ratio()).toBeGreaterThan(0.7);
      await expect(ratio()).toBeLessThan(0.95);
    }
    const previous = ratio();
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(bar).toHaveAttribute("aria-valuetext", "20%");
    const retry = fill.getAnimations().at(0);
    if (!reduced) {
      if (!retry) throw new Error("Missing replacement fill transition");
      retry.pause();
      await retry.ready;
      retry.currentTime = 0;
      await expect(ratio()).toBeCloseTo(previous, 2);
      retry.finish();
    }
    await expect(ratio()).toBeCloseTo(0.2, 2);
  },
};

/** A reduced-motion preference keeps the waiting dots centered and makes value changes immediate. */
export const ReducedMotion: Story = {
  render: UploadProgress,
  beforeEach: () => {
    const nativeMatchMedia = window.matchMedia.bind(window);
    const media = spyOn(window, "matchMedia").mockImplementation((query) =>
      nativeMatchMedia(query === "(prefers-reduced-motion: reduce)" ? "all" : query),
    );
    return () => {
      media.mockRestore();
    };
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const track = canvasElement.querySelector(".metro-progress-bar");
    const slots = track?.querySelectorAll(".metro-progress-bar-slot");
    if (!track || !slots) throw new Error("Missing waiting progress");
    const bounds = track.getBoundingClientRect();
    const first = slots.item(0).getBoundingClientRect();
    const last = slots.item(4).getBoundingClientRect();
    await expect((Math.min(first.left, last.left) + Math.max(first.right, last.right)) / 2).toBeCloseTo(
      (bounds.left + bounds.right) / 2,
      1,
    );
    await expect(track.getAnimations({ subtree: true })).toHaveLength(0);

    await userEvent.click(canvas.getByRole("button", { name: "Show measured progress" }));
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    const fill = track.querySelector(".metro-progress-bar-indicator");
    if (!fill) throw new Error("Missing measured fill");
    await expect(fill.getAnimations()).toHaveLength(0);
    await expect(fill.getBoundingClientRect().width / bounds.width).toBeCloseTo(0.2, 2);
  },
};

function ResizableWaitingBar(args: ProgressBarProps): ReactElement {
  const [width, setWidth] = useState(160);
  const [rtl, setRtl] = useState(false);
  return (
    <div className="sb-metro-stack">
      <div dir={rtl ? "rtl" : "ltr"} style={{ inlineSize: width, maxInlineSize: "100%" }}>
        <ProgressBar {...args} indeterminate />
      </div>
      <div className="sb-metro-actions">
        <Button onClick={() => setWidth(240)}>Medium width</Button>
        <Button onClick={() => setWidth(300)}>Wide width</Button>
        <Button onClick={() => setRtl(true)}>Read right to left</Button>
      </div>
    </div>
  );
}

/** The running dots keep their phase when the container changes size or reading direction. */
export const ResizableIndeterminate: Story = {
  render: ResizableWaitingBar,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const track = canvasElement.querySelector(".metro-progress-bar");
    const dot = track?.querySelector(".metro-progress-bar-dot");
    if (!track || !dot) throw new Error("Missing progress dot");
    const distance = (): number => track.getBoundingClientRect().width / 3;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const movement = dot
      .getAnimations()
      .find(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect.getKeyframes().some((frame) => "translate" in frame),
      );
    const translation = (): number => Number(getComputedStyle(dot).translate.replace("px", ""));
    await expect(getComputedStyle(dot).inlineSize).toBe("4px");
    if (!reduced) {
      if (!movement) throw new Error("Missing running dot animation");
      movement.pause();
      await movement.ready;
      movement.currentTime = 1000;
      await expect(translation()).toBeCloseTo(distance(), 1);
    }

    await userEvent.click(canvas.getByRole("button", { name: "Medium width" }));
    await expect(getComputedStyle(dot).inlineSize).toBe("5px");
    await userEvent.click(canvas.getByRole("button", { name: "Wide width" }));
    await expect(getComputedStyle(dot).inlineSize).toBe("6px");
    if (movement) {
      await expect(dot.getAnimations()).toContain(movement);
      await expect(translation()).toBeCloseTo(distance(), 1);
    }

    await userEvent.click(canvas.getByRole("button", { name: "Read right to left" }));
    if (movement) {
      await expect(translation()).toBeCloseTo(-distance(), 1);
      movement.play();
    }
  },
};
