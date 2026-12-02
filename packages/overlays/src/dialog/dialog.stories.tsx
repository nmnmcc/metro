/// <reference types="vite/client" />

import { Button, Radio, RadioGroup } from "@nmnmcc/metro-controls";
import { MetroProvider } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor } from "storybook/test";

import { Flyout } from "../flyout/flyout.js";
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
    await step("Actions stop accepting commands as soon as exit starts", async () => {
      fireEvent.click(trigger);
      const dialog = await canvas.findByRole("dialog");
      fireEvent.click(canvas.getByRole("button", { name: "Close" }));
      await waitFor(() => expect(dialog).toHaveAttribute("data-ending-style"));
      fireEvent.click(canvas.getByRole("button", { name: "Try again" }));
      await expect(onRetry).not.toHaveBeenCalled();
      await expect(onCloseAction).toHaveBeenCalledTimes(2);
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
  parameters: { platform: "desktop" },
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

export const WithoutTitle: Story = {
  args: { title: undefined, children: "Everything is up to date." },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Sync photos" });
    await userEvent.click(trigger);
    await canvas.findByRole("dialog", { name: "Everything is up to date." });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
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
    const trigger = canvas.getByRole("button", { name: "Delete" });
    await userEvent.click(trigger);
    const dialog = await canvas.findByRole("alertdialog", { name: "Delete 3 photos?" });
    await waitFor(() => expect(dialog).toBeVisible());
    await waitFor(() => expect(canvas.getByRole("button", { name: "Cancel" })).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeVisible());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

const onDelete = fn();
const deletionMessage = "This action cannot be undone.";

/** When the safe action is unavailable, focus the explanation ahead of any remaining action. */
export const DisabledSafeAction: Story = {
  render: (args) => (
    <AlertDialog
      {...args}
      title="Delete 3 photos?"
      actions={[
        { label: "Delete", onAction: onDelete },
        { label: "Cancel", disabled: true },
      ]}
      cancelAction={1}
      trigger={(props) => <Button {...props}>Review deletion</Button>}
    >
      {deletionMessage}
    </AlertDialog>
  ),
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Review deletion" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const dialog = await canvas.findByRole("alertdialog", { name: "Delete 3 photos?" });
    const message = canvas.getByText(deletionMessage);
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(dialog).toHaveAccessibleDescription(deletionMessage);
    await expect(message).toHaveFocus();
    await userEvent.keyboard("{Enter}{Escape}");
    await expect(onDelete).not.toHaveBeenCalled();
    await expect(dialog).toHaveAttribute("open");
    await expect(dialog).not.toHaveAttribute("data-ending-style");

    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Delete" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(onDelete).toHaveBeenCalledOnce();
    await waitFor(() => expect(trigger).toHaveFocus());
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
    await waitFor(() => expect(dialog).toHaveAttribute("data-ending-style"));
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
    await waitFor(() => expect(dialog).not.toHaveAttribute("data-ending-style"));
    await waitFor(() => expect(dialog.getAnimations()).toHaveLength(0));
    expect(dialog).toHaveAttribute("open");
    expect(getComputedStyle(dialog).transform).toBe("none");
  },
};

/** The visible band follows its app window when the window narrows while the dialog is open. */
export const ResizeDuringOpen: Story = {
  render: function Render(args) {
    const [narrow, setNarrow] = useState(false);
    return (
      <MetroProvider style={{ inlineSize: narrow ? "min(100%, 280px)" : "min(100%, 520px)", minBlockSize: 420 }}>
        <Dialog {...args}>
          <Button onClick={() => setNarrow((value) => !value)}>Change layout</Button>
        </Dialog>
      </MetroProvider>
    );
  },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Sync photos" });
    const host = trigger.closest(".metro-provider");
    if (!host) throw new Error("Missing dialog host");
    await userEvent.click(trigger);
    const dialog = await canvas.findByRole("dialog");
    const initialWidth = host.getBoundingClientRect().width;
    await expect(dialog.getBoundingClientRect().width).toBeCloseTo(initialWidth, 0);
    await userEvent.click(canvas.getByRole("button", { name: "Change layout" }));
    await expect(host.getBoundingClientRect().width).toBeLessThan(initialWidth);
    await waitFor(() =>
      expect(dialog.getBoundingClientRect().width).toBeCloseTo(host.getBoundingClientRect().width, 0),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

const privacy = "Datenschutzeinstellungsüberprüfung";

/** Long names fit in a narrow right-to-left layouts window with the desktop band and the phone layout. */
export const NarrowLocalized: Story = {
  args: {
    title: privacy,
    children: privacy.repeat(2),
    actions: [{ label: privacy }, { label: "Close" }],
  },
  render: function Render(args) {
    const [phone, setPhone] = useState(false);
    return (
      <MetroProvider
        dir="rtl"
        platform={phone ? "phone" : "desktop"}
        style={{ inlineSize: "min(100%, 280px)", minBlockSize: 420 }}
      >
        <div className="sb-metro-actions">
          <Dialog {...args} />
          <Button onClick={() => setPhone((value) => !value)}>Switch layout</Button>
        </div>
      </MetroProvider>
    );
  },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Sync photos" });
    const verifyLayout = async (platform: "desktop" | "phone"): Promise<void> => {
      await userEvent.click(trigger);
      const dialog = await canvas.findByRole("dialog", { name: privacy });
      await expect(dialog).toHaveAttribute("data-platform", platform);
      await waitFor(() => expect(dialog.getAnimations()).toHaveLength(0));
      await expect(dialog.scrollWidth).toBe(dialog.clientWidth);
      const bounds = dialog.getBoundingClientRect();
      const close = canvas.getByRole("button", { name: "Close" });
      const closeRect = close.getBoundingClientRect();
      const actionRect = canvas.getByRole("button", { name: privacy }).getBoundingClientRect();
      await expect(Math.min(closeRect.left, actionRect.left)).toBeGreaterThanOrEqual(bounds.left);
      await expect(Math.max(closeRect.right, actionRect.right)).toBeLessThanOrEqual(bounds.right);
      await userEvent.click(close);
      await waitFor(() => expect(trigger).toHaveFocus());
    };
    await verifyLayout("desktop");
    await userEvent.click(canvas.getByRole("button", { name: "Switch layout" }));
    await verifyLayout("phone");
  },
};

/** A short choice can open a flyout within the same modal focus boundary. */
export const NestedFlyout: Story = {
  args: {
    children: (
      <Flyout title="Connection help" trigger={(props) => <Button {...props}>Show help</Button>} placement="bottom">
        <Button>Copy instructions</Button>
      </Flyout>
    ),
  },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Sync photos" });
    await userEvent.click(trigger);
    const dialog = await canvas.findByRole("dialog", { name: "No internet connection" });
    const help = canvas.getByRole("button", { name: "Show help" });
    await userEvent.click(help);
    const flyout = await canvas.findByRole("dialog", { name: "Connection help" });
    await expect(dialog).toContainElement(flyout);
    await waitFor(() => expect(canvas.getByRole("button", { name: "Copy instructions" })).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(help).toHaveFocus());
    await expect(dialog).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

const onOuterClose = fn();
const onInnerClose = fn();

/** Closing a confirmation returns focus to its trigger inside the parent modal. */
export const NestedDialog: Story = {
  args: {
    onClose: onOuterClose,
    children: (
      <AlertDialog
        title="Discard offline changes?"
        actions={[{ label: "Discard" }, { label: "Keep edits" }]}
        cancelAction={1}
        onClose={onInnerClose}
        trigger={(props) => <Button {...props}>Review offline changes</Button>}
      >
        Your edits haven’t synced yet.
      </AlertDialog>
    ),
  },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Sync photos" });
    await userEvent.click(trigger);
    const outer = await canvas.findByRole("dialog", { name: "No internet connection" });
    const review = canvas.getByRole("button", { name: "Review offline changes" });
    await userEvent.click(review);
    const inner = await canvas.findByRole("alertdialog", { name: "Discard offline changes?" });
    await expect(outer).toContainElement(inner);
    await expect(canvas.getByRole("button", { name: "Keep edits" })).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(onInnerClose).toHaveBeenCalledOnce());
    await expect(onOuterClose).not.toHaveBeenCalled();
    await expect(outer).toBeVisible();
    await expect(inner).not.toBeVisible();
    await expect(review).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(onOuterClose).toHaveBeenCalledOnce());
    await expect(trigger).toHaveFocus();
  },
};

const onTab = fn();

/** Keyboard traversal wraps at the modal boundary and follows the checked radio in a group. */
export const ModalTabOrder: Story = {
  args: {
    onKeyDown(event) {
      if (event.key === "Tab") onTab(event.nativeEvent.isTrusted);
    },
    children: (
      <RadioGroup label="Connection quality" name="connection" defaultValue="fast" orientation="horizontal">
        <Radio value="standard">Standard</Radio>
        <Radio value="fast">Fast</Radio>
      </RadioGroup>
    ),
  },
  play: async ({ canvas }) => {
    const keys =
      import.meta.env.MODE === "test" ? (await import("vitest/browser")).userEvent.keyboard : userEvent.keyboard;
    const trigger = canvas.getByRole("button", { name: "Sync photos" });
    trigger.focus();
    await keys("{Enter}");
    const close = await canvas.findByRole("button", { name: "Close" });
    const fast = canvas.getByRole("radio", { name: "Fast" });
    const retry = canvas.getByRole("button", { name: "Try again" });
    await expect(close).toHaveFocus();

    await keys("{Tab}");
    await expect(fast).toHaveFocus();
    if (import.meta.env.MODE === "test") await expect(onTab).toHaveBeenCalledWith(true);
    await keys("{Tab}");
    await expect(retry).toHaveFocus();
    await keys("{Tab}");
    await expect(close).toHaveFocus();
    await keys("{Shift>}{Tab}{/Shift}");
    await expect(retry).toHaveFocus();
    await keys("{Shift>}{Tab}{/Shift}");
    await expect(fast).toHaveFocus();
    await keys("{Shift>}{Tab}{/Shift}");
    await expect(close).toHaveFocus();
    await keys("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

const onConfirm = fn();

export const EditableContent: Story = {
  args: {
    actions: [{ label: "Confirm", onAction: onConfirm }, { label: "Close" }],
    children: (
      <>
        <details>
          <summary>More information</summary>
          <p>These changes apply to this album.</p>
        </details>
        {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native input would not exercise the edit host's Tab behavior */}
        <div role="textbox" aria-label="Album note" contentEditable />
      </>
    ),
  },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Sync photos" });
    await userEvent.click(trigger);
    const dialog = await canvas.findByRole("dialog", { name: "No internet connection" });
    const summary = canvas.getByText("More information");
    const editor = canvas.getByRole("textbox", { name: "Album note" });
    const close = canvas.getByRole("button", { name: "Close" });
    await expect(close).toHaveFocus();
    await userEvent.tab();
    await expect(summary).toHaveFocus();
    await userEvent.tab();
    await expect(editor).toHaveFocus();
    fireEvent.keyDown(editor, { key: "Escape", isComposing: true });
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(editor, { key: "Tab", isComposing: true });
    await expect(editor).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(summary).toHaveFocus();
    if (import.meta.env.MODE === "test") {
      const { userEvent: browserKeys } = await import("vitest/browser");
      await browserKeys.keyboard("{Enter}");
      await expect(summary.closest("details")).toHaveAttribute("open");
    } else {
      await userEvent.keyboard("{Enter}");
    }
    await expect(onConfirm).not.toHaveBeenCalled();
    await expect(dialog).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** A controlled dialog can be removed at once and return focus to its external trigger. */
export const UnmountWhileOpen: Story = {
  render: function Render() {
    const [show, setShow] = useState(false);
    return (
      <>
        <Button onClick={() => setShow(true)}>Preview album</Button>
        {show && (
          <Dialog title="Album preview" open actions={[{ label: "Done", onAction: () => setShow(false) }]}>
            The preview contains eight photos.
          </Dialog>
        )}
      </>
    );
  },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Preview album" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const dialog = await canvas.findByRole("dialog", { name: "Album preview" });
    const close = canvas.getByRole("button", { name: "Done" });
    await expect(close).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await expect(trigger).toHaveFocus();
  },
};
