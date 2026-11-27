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
    action: <Button>Retry sync</Button>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Sync failed");
    await expect(canvas.getByRole("button", { name: "Retry sync" })).toBeVisible();
  },
};

/** An initially open notice is immediately visible and animates when reopened. */
export const Dismissible: Story = {
  render: function Render(args) {
    const [open, setOpen] = useState(true);
    return (
      <>
        <Notice {...args} open={open} close={{ label: "Close", onClose: () => setOpen(false) }} />
        <Button onClick={() => setOpen(true)}>Show notice</Button>
      </>
    );
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const notice = canvasElement.querySelector(".metro-notice");
    if (!notice) throw new Error("Notice did not mount.");
    expect(notice.getAnimations()).toHaveLength(0);
    await expect(notice).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(getComputedStyle(notice).display).toBe("none"));
    await expect(notice).toHaveAttribute("inert");
    await userEvent.click(canvas.getByRole("button", { name: "Show notice" }));
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      expect(notice.getAnimations().length).toBeGreaterThan(0);
    }
    await waitFor(() => expect(notice).toBeVisible());
  },
};
