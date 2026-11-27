import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { Button } from "../button/button.js";
import { Notice } from "./notice.js";

const meta = {
  title: "Controls/Feedback/Notice",
  component: Notice,
  args: { kind: "info", open: true, children: "The collection has changes waiting to be synced." },
  argTypes: { kind: { control: "inline-radio", options: ["info", "success", "warning", "error"] } },
  parameters: { layout: "padded", controls: { exclude: ["action", "close"] } },
} satisfies Meta<typeof Notice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Info: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("changes waiting to be synced");
  },
};

export const Success: Story = { args: { kind: "success", children: "Collection saved." } };

const dismiss = fn();
const retry = fn();

/** A close control with a text label (METRO.md §6.2). */
export const Warning: Story = {
  args: {
    kind: "warning",
    children: "You are offline. Changes are saved on this device.",
    close: { label: "Dismiss warning", onClose: dismiss },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Dismiss warning" }));
    await expect(dismiss).toHaveBeenCalledOnce();
  },
};

/** Errors are announced at once and offer the action that fixes them. */
export const ErrorWithAction: Story = {
  args: {
    kind: "error",
    children: "Sync failed. Check the connection and try again.",
    action: (
      <>
        <Button variant="accent" onClick={retry}>
          Retry sync
        </Button>
        <Button disabled>View sync history</Button>
      </>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Sync failed");
    const retryButton = canvas.getByRole("button", { name: "Retry sync" });
    const historyButton = canvas.getByRole("button", { name: "View sync history" });
    await expect(retryButton).toHaveStyle({
      color: getComputedStyle(retryButton).getPropertyValue("--metro-on-accent"),
    });
    await expect(historyButton).toBeDisabled();
    const probe = historyButton.ownerDocument.createElement("span");
    probe.style.color = "var(--metro-disabled)";
    historyButton.before(probe);
    const disabledColor = getComputedStyle(probe).color;
    probe.remove();
    await expect(historyButton).toHaveStyle({ color: disabledColor });
    await userEvent.tab();
    await expect(retryButton).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(retry).toHaveBeenCalledOnce();
  },
};

/** An initially open notice is immediately visible. A new request reverses the current transition. */
export const Dismissible: Story = {
  render: function Render(args) {
    const [open, setOpen] = useState(true);
    return (
      <div className="sb-metro-stack">
        <Notice {...args} open={open} close={{ label: "Close", onClose: () => setOpen(false) }} />
        <Button style={{ justifySelf: "start" }} onClick={() => setOpen(true)}>
          Show notice
        </Button>
      </div>
    );
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const notice = canvasElement.querySelector(".metro-notice");
    if (!notice) throw new Error("Notice did not mount.");
    const close = canvas.getByRole("button", { name: "Close" });
    const show = canvas.getByRole("button", { name: "Show notice" });
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seek = (fraction: number): number => {
      for (const animation of notice.getAnimations()) {
        const duration = animation.effect?.getComputedTiming().duration;
        if (typeof duration !== "number") continue;
        animation.pause();
        animation.currentTime = duration * fraction;
      }
      return Number(getComputedStyle(notice).opacity);
    };

    expect(notice.getAnimations()).toHaveLength(0);
    await expect(notice).toBeVisible();
    await userEvent.tab();
    await expect(close).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(notice).toHaveAttribute("inert");
    if (reduced) expect(notice.getAnimations()).toHaveLength(0);
    await waitFor(() => expect(getComputedStyle(notice).display).toBe("none"));
    await userEvent.click(show);
    if (reduced) {
      expect(notice.getAnimations()).toHaveLength(0);
      await expect(notice).toBeVisible();
      return;
    }

    const entering = seek(0.25);
    expect(entering).toBeGreaterThan(0);
    expect(entering).toBeLessThan(1);

    await userEvent.click(close);
    expect(seek(0)).toBeCloseTo(entering, 1);
    const leaving = seek(0.75);
    expect(leaving).toBeLessThan(entering);

    await userEvent.click(show);
    expect(seek(0)).toBeCloseTo(leaving, 1);
    for (const animation of notice.getAnimations()) animation.play();
    await waitFor(() => expect(getComputedStyle(notice).opacity).toBe("1"));
    await expect(notice).not.toHaveAttribute("inert");
    await expect(canvas.getByRole("button", { name: "Close" })).toBe(close);
  },
};
