import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor } from "storybook/test";
import { AlertDialog, Dialog } from "./dialog.js";

const onRetry = fn();
const onCloseAction = fn();

const meta = {
  title: "Overlays/Dialog",
  component: Dialog,
  args: {
    title: "No internet connection",
    children: "Check that you're connected, then try again.",
    actions: [
      { label: "Try again", onAction: onRetry },
      { label: "Close", onAction: onCloseAction },
    ],
    defaultAction: 0,
    cancelAction: 1,
    onOpenChange: fn(),
    trigger: (props) => <Button {...props}>Sync photos</Button>,
  },
  parameters: { controls: { exclude: ["trigger", "actions"] } },
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A full-width band centered on a dimmed page. Focus starts on the cancel action, Esc runs it and focus returns to the
 * button that opened the dialog.
 */
export const Desktop: Story = {
  play: async ({ canvas, step }) => {
    const trigger = canvas.getByRole("button", { name: "Sync photos" });
    await step("Opens modally with focus on the safe action", async () => {
      await userEvent.click(trigger);
      const dialog = await canvas.findByRole("dialog", { name: "No internet connection" });
      await waitFor(() => expect(dialog).toBeVisible());
      await expect(dialog).toHaveAccessibleDescription("Check that you're connected, then try again.");
      await waitFor(() => expect(canvas.getByRole("button", { name: "Close" })).toHaveFocus());
      const band = dialog.getBoundingClientRect();
      await expect(band.width).toBeCloseTo(window.innerWidth, -1);
      await expect(Math.abs(band.top + band.height / 2 - window.innerHeight / 2)).toBeLessThan(2);
      await expect(canvas.getByRole("button", { name: "Try again" })).toHaveClass("metro-button--accent");
    });
    await step("Esc runs the cancel action and restores focus", async () => {
      await userEvent.keyboard("{Escape}");
      await expect(onCloseAction).toHaveBeenCalledOnce();
      await waitFor(() => expect(canvas.getByRole("dialog", { hidden: true })).not.toBeVisible());
      await waitFor(() => expect(trigger).toHaveFocus());
    });
    await step("The default action runs and closes", async () => {
      await userEvent.click(trigger);
      await userEvent.click(await canvas.findByRole("button", { name: "Try again" }));
      await expect(onRetry).toHaveBeenCalledOnce();
      await waitFor(() => expect(canvas.getByRole("dialog", { hidden: true })).not.toBeVisible());
    });
  },
};

const onEnter = fn();

/** Enter runs the default action when focus is not on another button. */
export const DefaultAction: Story = {
  args: {
    title: "Save changes to this album?",
    children: <p tabIndex={-1}>Your edits to 3 photos haven’t been saved.</p>,
    actions: [{ label: "Save", onAction: onEnter }, { label: "Don't save" }, { label: "Cancel" }],
    cancelAction: 2,
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sync photos" }));
    const message = await canvas.findByText("Your edits to 3 photos haven’t been saved.");
    await waitFor(() => expect(canvas.getByRole("button", { name: "Cancel" })).toHaveFocus());
    message.focus();
    await userEvent.keyboard("{Enter}");
    await expect(onEnter).toHaveBeenCalledOnce();
    await waitFor(() => expect(canvas.getByRole("dialog", { hidden: true })).not.toBeVisible());
  },
};

/** Without actions the dialog gets a single Close action, which Esc also runs. */
export const Informational: Story = {
  args: {
    title: "Album shared",
    children: "Everyone with the link can see these photos.",
    actions: undefined,
    cancelAction: undefined,
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sync photos" }));
    const close = await canvas.findByRole("button", { name: "Close" });
    await waitFor(() => expect(close).toHaveFocus());
    await userEvent.click(close);
    await waitFor(() => expect(canvas.getByRole("dialog", { hidden: true })).not.toBeVisible());
  },
};

/** A confirmation that interrupts the user is an alert dialog. */
export const Alert: Story = {
  render: (args) => (
    <AlertDialog
      {...args}
      title="Delete 3 photos?"
      actions={[{ label: "Delete" }, { label: "Cancel" }]}
      cancelAction={1}
      trigger={(props) => <Button {...props}>Delete</Button>}
    >
      They will be removed from all your devices.
    </AlertDialog>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete" }));
    const dialog = await canvas.findByRole("alertdialog", { name: "Delete 3 photos?" });
    await waitFor(() => expect(dialog).toBeVisible());
    await waitFor(() => expect(canvas.getByRole("button", { name: "Cancel" })).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeVisible());
  },
};

/** Phone: a band across the top of the screen that swivels in and out, with half-width buttons. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  args: { actions: [{ label: "try again", onAction: onRetry }, { label: "close" }], cancelAction: 1 },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sync photos" }));
    const dialog = await canvas.findByRole("dialog", { name: "No internet connection" });
    await waitFor(() => expect(dialog.getAnimations().length).toBe(0));
    const screen = canvasElement.querySelector(".metro-provider")?.getBoundingClientRect();
    const band = dialog.getBoundingClientRect();
    await expect(band.top).toBeCloseTo(Math.max(0, screen?.top ?? 0), 0);
    await expect(band.left).toBeCloseTo(screen?.left ?? 0, 0);
    await expect(band.width).toBeCloseTo(screen?.width ?? 0, 0);
    const retry = canvas.getByRole("button", { name: "try again" });
    const dismiss = canvas.getByRole("button", { name: "close" });
    await expect(retry.getBoundingClientRect().width).toBeCloseTo(dismiss.getBoundingClientRect().width, 0);
    await expect(retry.getBoundingClientRect().width).toBeGreaterThan(band.width / 2 - 60);
    await waitFor(() => expect(canvas.getByRole("button", { name: "close" })).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeVisible());
  },
};

/** Reopening during a phone exit keeps the same native dialog open and releases all motion styles. */
export const InterruptedPhone: Story = {
  parameters: { platform: "phone" },
  render: function Render(args) {
    const [open, setOpen] = useState(false);
    return (
      <Dialog {...args} open={open} onOpenChange={setOpen}>
        <Button onClick={() => setOpen(true)}>Reopen</Button>
      </Dialog>
    );
  },
  play: async ({ canvas }) => {
    fireEvent.click(canvas.getByRole("button", { name: "Sync photos" }));
    const dialog = await canvas.findByRole("dialog");
    const reopen = canvas.getByRole("button", { name: "Reopen" });
    const entering = dialog
      .getAnimations()
      .find(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect.getKeyframes().some((frame) => "transform" in frame),
      );
    expect(entering).toBeDefined();
    if (entering) {
      entering.pause();
      entering.currentTime = 35;
    }
    const before = getComputedStyle(dialog).transform;
    fireEvent.click(canvas.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(dialog).toHaveAttribute("data-metro-closing"));
    expect(entering?.playState).toBe("idle");
    const leaving = dialog
      .getAnimations()
      .find(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect.getKeyframes().some((frame) => "transform" in frame),
      );
    expect(leaving).toBeDefined();
    if (leaving) {
      leaving.pause();
      leaving.currentTime = 0;
    }
    const expected = new DOMMatrixReadOnly(before).toFloat64Array();
    const actual = new DOMMatrixReadOnly(getComputedStyle(dialog).transform).toFloat64Array();
    expect(actual.every((value, index) => Math.abs(value - (expected[index] ?? 0)) < 0.00001)).toBe(true);
    fireEvent.click(reopen);
    await waitFor(() => expect(dialog).not.toHaveAttribute("data-metro-closing"));
    await waitFor(() => expect(dialog.getAnimations()).toHaveLength(0));
    expect(dialog).toHaveAttribute("open");
    expect(getComputedStyle(dialog).transform).toBe("none");
  },
};
