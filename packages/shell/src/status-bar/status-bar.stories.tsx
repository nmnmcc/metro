import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor } from "storybook/test";

import { StatusBar } from "./status-bar.js";
import type { StatusBarProps, StatusBarProgress } from "./status-bar.js";

const meta = {
  title: "Shell/StatusBar",
  component: StatusBar,
  parameters: { platform: "phone" },
  args: {
    signal: 3,
    dataConnection: "3G",
    wifi: 4,
    bluetooth: true,
    battery: { level: 0.72, charging: true },
    time: new Date(2026, 10, 27, 14, 5),
    locale: "en-GB",
  },
  render: (args) => (
    <>
      <StatusBar {...args} />
      <main aria-label="Photo library">
        <h1 style={{ margin: 0 }}>Photo library</h1>
      </main>
    </>
  ),
} satisfies Meta<typeof StatusBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Show the phone indicators on request, then return to the clock without losing focus. */
export const RevealIndicators: Story = {
  args: { revealDuration: 600 },
  play: async ({ canvas }) => {
    const bar = await canvas.findByRole("region", { name: "Status bar" });
    const toggle = canvas.getByRole("button", { name: "Show status indicators" });
    const canvasContent = canvas.getByRole("main", { name: "Photo library" });
    const provider = bar.closest(".metro-provider");
    const indicators = bar.querySelector(".metro-status-bar-indicators");
    if (!provider) throw new Error("Expected the phone frame around the status bar.");
    if (!indicators) throw new Error("Expected the status indicators in the phone frame.");
    const barBox = bar.getBoundingClientRect();
    const providerBox = provider.getBoundingClientRect();
    const contentBox = canvasContent.getBoundingClientRect();
    expect(barBox.left).toBeCloseTo(providerBox.left, 0);
    expect(barBox.width).toBeCloseTo(providerBox.width, 0);
    expect(contentBox.left - providerBox.left).toBeCloseTo(provider.clientWidth * (24 / 480), 0);
    expect(contentBox.top).toBeGreaterThanOrEqual(barBox.bottom - 1);
    const clock = canvas.getByText("14:05");
    expect(clock).toBeVisible();
    bar.style.setProperty("--metro-caption-size", "1.5rem");
    bar.style.setProperty("--metro-caption-leading", "2.25rem");
    await waitFor(() => {
      const grownBar = bar.getBoundingClientRect();
      const clockBox = clock.getBoundingClientRect();
      expect(grownBar.height).toBeGreaterThan(barBox.height);
      expect(clockBox.top).toBeGreaterThanOrEqual(grownBar.top);
      expect(clockBox.bottom).toBeLessThanOrEqual(grownBar.bottom);
      expect(canvasContent.getBoundingClientRect().top).toBeGreaterThanOrEqual(grownBar.bottom - 1);
    });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(bar.getAnimations({ subtree: true })).toHaveLength(0);
    toggle.focus();
    await userEvent.keyboard("{Enter}");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveAttribute("aria-controls", indicators.id);
    for (const name of ["Signal strength 3 of 5", "Wi-Fi 4 of 5", "Battery 72%, charging"]) {
      expect(canvas.getByText(name).closest("[aria-hidden='true']")).toBeNull();
    }
    await waitFor(() => expect(toggle).toHaveAttribute("aria-expanded", "false"));
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const exit = indicators.getAnimations().at(0);
      if (!exit) throw new Error("Expected the indicator row to slide out.");
      exit.pause();
      exit.currentTime = 45;
      const interruptedTop = indicators.getBoundingClientRect().top;
      await userEvent.keyboard(" ");
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      expect(exit.playState).toBe("idle");
      const reenter = indicators.getAnimations().at(0);
      if (!reenter) throw new Error("Expected the indicator row to slide back in.");
      reenter.pause();
      reenter.currentTime = 0;
      expect(indicators.getBoundingClientRect().top).toBeCloseTo(interruptedTop, 0);
      await waitFor(() => expect(toggle).toHaveAttribute("aria-expanded", "false"));
    }
    expect(toggle).toHaveFocus();
    expect(canvas.getByText("Battery 72%, charging").closest("[aria-hidden='true']")).toBeInTheDocument();
  },
};

function OverlayExample(args: StatusBarProps) {
  const [opacity, setOpacity] = useState(args.opacity ?? 1);
  const [visible, setVisible] = useState(true);
  return (
    <>
      <StatusBar {...args} opacity={opacity} visible={visible} />
      <main aria-label="Photo library" className="sb-metro-actions">
        <Button onClick={() => setOpacity(1)}>Reserve status space</Button>
        <Button onClick={() => setVisible(false)}>Hide status bar</Button>
      </main>
    </>
  );
}

/** An overlaid bar yields to the canvas; opaque chrome reserves space only while shown. */
export const Overlaid: Story = {
  args: { opacity: 0.65, collapsed: false, roaming: true },
  parameters: { layout: "fullscreen" },
  render: (args) => <OverlayExample {...args} />,
  play: async ({ canvas }) => {
    const bar = await canvas.findByRole("region", { name: "Status bar" });
    const page = canvas.getByRole("main", { name: "Photo library" });
    expect(page.getBoundingClientRect().top).toBeCloseTo(bar.getBoundingClientRect().top, 0);
    expect(canvas.getByText("Roaming").closest("[aria-hidden='true']")).toBeNull();
    expect(canvas.queryByRole("button", { name: "Show status indicators" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Reserve status space" }));
    expect(page.getBoundingClientRect().top).toBeCloseTo(bar.getBoundingClientRect().bottom, 0);
    await userEvent.click(canvas.getByRole("button", { name: "Hide status bar" }));
    expect(bar).not.toBeInTheDocument();
    expect(page.getBoundingClientRect().top).toBeCloseTo(0, 0);
  },
};

function ProgressExample({ progress: initialProgress, ...args }: StatusBarProps) {
  const [progress, setProgress] = useState<StatusBarProgress | undefined>(
    initialProgress ?? {
      text: "Synchronizing photographs",
      value: null,
      indeterminate: false,
    },
  );
  return (
    <>
      <StatusBar {...args} {...(progress === undefined ? {} : { progress })} />
      <main aria-label="Photo library" className="sb-metro-actions" data-orientation="vertical">
        <Button onClick={() => setProgress({ text: "Uploading photos to the shared family album", value: 0.3 })}>
          Start upload
        </Button>
        <Button onClick={() => setProgress({ text: "Uploading photos to the shared family album", value: 0.85 })}>
          Advance upload
        </Button>
        <Button onClick={() => setProgress(undefined)}>Complete upload</Button>
      </main>
    </>
  );
}

/** The status text occupies the start side and progress keeps the full-width track through mode updates. */
export const Progress: Story = {
  render: (args) => <ProgressExample {...args} />,
  play: async ({ canvas }) => {
    const bar = await canvas.findByRole("region", { name: "Status bar" });
    const progress = canvas.getByRole("progressbar", { name: "Synchronizing photographs" });
    const track = bar.querySelector(".metro-progress-indicator-track");
    if (!track) throw new Error("Expected the bar to contain a progress track.");
    expect(track).toHaveClass("metro-progress-bar");
    expect(progress).not.toHaveAttribute("value");
    const trackBox = track.getBoundingClientRect();
    const barBox = bar.getBoundingClientRect();
    expect(trackBox.width).toBeCloseTo(barBox.width, 0);
    expect(trackBox.top - barBox.top).toBeCloseTo(Number(getComputedStyle(bar).paddingBlockStart.replace("px", "")), 0);
    expect(trackBox.height).toBeCloseTo(
      4 * Number(getComputedStyle(track).getPropertyValue("--metro-wp").trim().replace("px", "")),
      1,
    );
    const battery = canvas.getByText("Battery 72%, charging");
    expect(battery.closest("[aria-hidden='true']")).not.toBeNull();
    const dotAnimations = track.getAnimations({ subtree: true });
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rtl = getComputedStyle(bar).direction === "rtl";
    const dots = Array.from(track.querySelectorAll(".metro-progress-bar-dot"));
    const dotBoxes = dots.map((dot) => dot.getBoundingClientRect());
    expect(dotBoxes).toHaveLength(5);
    for (const dotBox of dotBoxes) expect(dotBox.width).toBeCloseTo(trackBox.height, 1);
    if (reducedMotion) {
      expect(dotAnimations).toHaveLength(0);
      const groupStart = Math.min(...dotBoxes.map((box) => box.left));
      const groupEnd = Math.max(...dotBoxes.map((box) => box.right));
      expect((groupStart + groupEnd) / 2).toBeCloseTo((trackBox.left + trackBox.right) / 2, 0);
      expect(groupEnd - groupStart).toBeGreaterThan(trackBox.height * 5);
    } else {
      const duration = dotAnimations[0]?.effect?.getComputedTiming().duration;
      if (typeof duration !== "number" || duration <= 0) throw new Error("Expected the running dots to animate.");
      for (const animation of dotAnimations) animation.pause();
      await Promise.all(dotAnimations.map((animation) => animation.ready));
      const centers: number[] = [];
      for (let sample = 0; sample < 40; sample++) {
        for (const animation of dotAnimations) animation.currentTime = (sample / 40) * duration;
        const visible = dots
          .filter((dot) => Number(getComputedStyle(dot).opacity) > 0)
          .map((dot) => {
            const box = dot.getBoundingClientRect();
            return { left: Math.max(box.left, trackBox.left), right: Math.min(box.right, trackBox.right) };
          })
          .filter(({ left, right }) => right - left >= 1);
        // Every pair of visible dots keeps at least one dot of clear space between them.
        for (const [index, box] of visible.entries()) {
          for (const other of visible.slice(index + 1)) {
            expect(Math.max(other.left - box.right, box.left - other.right)).toBeGreaterThanOrEqual(trackBox.height);
          }
        }
        if (visible.length === dots.length) {
          centers.push(visible.reduce((sum, box) => sum + (box.left + box.right) / 2, 0) / visible.length);
        }
      }
      expect(centers.length).toBeGreaterThan(1);
      expect((rtl ? -1 : 1) * ((centers.at(-1) ?? 0) - (centers[0] ?? 0))).toBeGreaterThan(0);
    }
    const start = canvas.getByRole("button", { name: "Start upload" });
    const advance = canvas.getByRole("button", { name: "Advance upload" });
    const complete = canvas.getByRole("button", { name: "Complete upload" });
    const startBox = start.getBoundingClientRect();
    const advanceBox = advance.getBoundingClientRect();
    const completeBox = complete.getBoundingClientRect();
    expect(advanceBox.top - startBox.bottom).toBeGreaterThanOrEqual(10);
    expect(completeBox.top - advanceBox.bottom).toBeGreaterThanOrEqual(10);
    await userEvent.click(start);
    const label = "Uploading photos to the shared family album";
    expect(canvas.getByRole("progressbar", { name: label })).toBe(progress);
    expect(progress).toHaveAttribute("value", "0.3");
    expect(progress).toHaveAttribute("max", "1");
    expect(dotAnimations.every((animation) => animation.playState === "idle")).toBe(true);
    expect(track.getBoundingClientRect().toJSON()).toEqual(trackBox.toJSON());
    const fill = track.querySelector(".metro-progress-bar-indicator");
    if (!fill) throw new Error("Expected the measured progress fill.");
    const fillBox = fill.getBoundingClientRect();
    expect(fillBox.width / trackBox.width).toBeCloseTo(0.3, 2);
    expect(rtl ? fillBox.right : fillBox.left).toBeCloseTo(rtl ? trackBox.right : trackBox.left, 1);
    expect(getComputedStyle(track).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    const statusLabel = canvas.getByText(label);
    expect(getComputedStyle(statusLabel).direction).toBe("ltr");
    const status = statusLabel.getBoundingClientRect();
    const clock = canvas.getByText("14:05").getBoundingClientRect();
    if (rtl) expect(status.left).toBeGreaterThanOrEqual(clock.right);
    else expect(status.right).toBeLessThanOrEqual(clock.left);
    await userEvent.click(advance);
    expect(progress).toHaveAttribute("value", "0.85");
    const toggle = canvas.getByRole("button", { name: "Show status indicators" });
    toggle.focus();
    await userEvent.keyboard("{Enter}");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    if (reducedMotion) expect(statusLabel.getAnimations()).toHaveLength(0);
    await waitFor(() =>
      expect(statusLabel.getBoundingClientRect().top).toBeGreaterThan(bar.getBoundingClientRect().bottom),
    );
    expect(battery.closest("[aria-hidden='true']")).toBeNull();
    expect(progress).toHaveAccessibleName(label);
    expect(progress).toHaveAttribute("value", "0.85");
    expect(track.getBoundingClientRect().toJSON()).toEqual(trackBox.toJSON());
    await userEvent.click(complete);
    expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(battery.closest("[aria-hidden='true']")).toBeNull();
    expect(complete).toHaveFocus();
  },
};

export const RightToLeftProgress: Story = { ...Progress, globals: { locale: "ar" } };

/** Indicators wrap within their available space when system text is enlarged. */
export const LargeTextProgress: Story = {
  args: {
    dataConnection: "Mobile data connection",
    progress: { text: "Synchronizing photographs", value: 0.5 },
  },
  globals: { locale: "ar" },
  play: async ({ canvas }) => {
    const bar = await canvas.findByRole("region", { name: "Status bar" });
    const provider = bar.closest<HTMLElement>(".metro-provider");
    if (!provider) throw new Error("Expected the phone frame around the status bar.");
    provider.style.inlineSize = "320px";
    bar.style.setProperty("--metro-caption-size", "2rem");
    bar.style.setProperty("--metro-caption-leading", "2.75rem");
    const status = canvas.getByText("Synchronizing photographs");
    const clock = canvas.getByText("14:05");
    const data = canvas.getByText("Mobile data connection");
    const toggle = canvas.getByRole("button", { name: "Show status indicators" });
    await userEvent.click(toggle);
    await waitFor(() => {
      const barBox = bar.getBoundingClientRect();
      const dataBox = data.getBoundingClientRect();
      expect(dataBox.left).toBeGreaterThanOrEqual(clock.getBoundingClientRect().right);
      expect(dataBox.top).toBeGreaterThanOrEqual(barBox.top);
      expect(dataBox.bottom).toBeLessThanOrEqual(barBox.bottom);
      expect(status.getBoundingClientRect().top).toBeGreaterThan(barBox.bottom);
    });
  },
};

/** A progress-only bar has no disclosure button and uses the fallback progress name. */
export const ProgressOnly: Story = {
  args: {
    battery: false,
    bluetooth: false,
    dataConnection: false,
    signal: false,
    time: Number.NaN,
    wifi: false,
    progress: { text: " ", label: "Photo upload", value: 0.5 },
  },
  play: async ({ canvas }) => {
    const bar = await canvas.findByRole("region", { name: "Status bar" });
    expect(canvas.getByRole("progressbar", { name: "Photo upload" })).toHaveAttribute("value", "0.5");
    expect(canvas.queryByRole("button", { name: "Show status indicators" })).not.toBeInTheDocument();
    expect(bar.querySelector("time")).toBeNull();
  },
};
