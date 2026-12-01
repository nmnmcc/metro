import type { Meta, StoryObj } from "@storybook/react-vite";
import { useId, useState } from "react";
import type { ReactElement } from "react";
import { expect, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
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
    // Keep the native progress accessible without painting its platform-specific track over the Metro design.
    await expect(getComputedStyle(ring).clipPath).toBe("inset(50%)");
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

function RetryExample(): ReactElement {
  const [active, setActive] = useState(false);
  const [large, setLarge] = useState(false);
  const title = useId();
  const description = useId();
  return (
    <>
      <p id={title}>{active ? "Signing in" : "Ready to sign in"}</p>
      {active && <p id={description}>Contacting the server</p>}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        <Button onClick={() => setActive(!active)}>{active ? "Complete" : "Start"}</Button>
        <Button onClick={() => setLarge(!large)}>{large ? "Shrink ring" : "Enlarge ring"}</Button>
        <ProgressRing
          active={active}
          size={large ? "large" : "medium"}
          aria-labelledby={title}
          aria-describedby={description}
        />
      </div>
    </>
  );
}

/** Complete and restart a task while keeping space for the indicator. */
export const Retry: Story = {
  render: () => <RetryExample />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const ring = canvasElement.querySelector(".metro-progress-ring");
    if (!ring) throw new Error("Missing progress ring");
    const getAnimations = (): Animation[] => ring.getAnimations({ subtree: true });
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = canvas.getByRole("button", { name: "Start" });
    const initialSize = ring.getBoundingClientRect().width;
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    await expect(getAnimations()).toHaveLength(0);

    await userEvent.click(start);
    const progress = canvas.getByRole("progressbar", { name: "Signing in" });
    await expect(progress).toHaveAccessibleDescription("Contacting the server");
    await expect(ring.getBoundingClientRect().width).toBe(initialSize);
    const firstRun = getAnimations();
    if (reducedMotion) await expect(firstRun).toHaveLength(0);
    else await expect(firstRun.length).toBeGreaterThan(0);

    await userEvent.click(canvas.getByRole("button", { name: "Complete" }));
    await expect(progress).not.toBeInTheDocument();
    await expect(getAnimations()).toHaveLength(0);
    await expect(firstRun.every((animation) => animation.playState === "idle")).toBe(true);
    await expect(ring.getBoundingClientRect().width).toBe(initialSize);

    await userEvent.click(start);
    await expect(canvas.getByRole("progressbar", { name: "Signing in" })).toBeInTheDocument();
    await expect(getAnimations()).toHaveLength(firstRun.length);
    await expect(getAnimations().every((animation) => !firstRun.includes(animation))).toBe(true);
  },
};

/** Changing the size adds or removes a dot without resetting the loop. */
export const Resize: Story = {
  render: () => <RetryExample />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Start" }));
    const first = canvasElement.querySelector(".metro-progress-ring-orbit");
    if (!first) throw new Error("Missing first progress ring dot");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reducedMotion) {
      await waitFor(async () => {
        await expect(Number(first.getAnimations()[0]?.currentTime)).toBeGreaterThanOrEqual(100);
      });
    }

    const resize = async (action: string, count: number): Promise<void> => {
      await userEvent.click(canvas.getByRole("button", { name: action }));
      await expect(canvasElement.querySelectorAll(".metro-progress-ring-dot")).toHaveLength(count);
      if (reducedMotion) {
        await expect(first.getAnimations()).toHaveLength(0);
        await expect(getComputedStyle(first).opacity).toBe("1");
      } else {
        const timing = first.getAnimations()[0]?.effect?.getComputedTiming();
        await expect(Number(timing?.localTime) - Number(timing?.delay)).toBeGreaterThanOrEqual(100);
      }
    };
    await resize("Enlarge ring", 6);
    await resize("Shrink ring", 5);
  },
};
