import { Button, IconButton } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor } from "storybook/test";

import { Flyout } from "../flyout/flyout.js";
import { Tooltip } from "./tooltip.js";
import type { TooltipProps } from "./tooltip.js";

const meta = {
  title: "Overlays/Tooltip",
  component: Tooltip,
  args: {
    content: "Add to favorites",
    placement: "top",
    onOpenChange: fn(),
    trigger: (props) => <IconButton {...props} icon="favorite" label="Favorite" />,
  },
  argTypes: { placement: { control: "inline-radio", options: ["top", "bottom", "start", "end"] } },
  parameters: { layout: "centered", controls: { exclude: ["trigger"] } },
  decorators: [
    (Story) => (
      <div style={{ display: "grid", placeItems: "center", minBlockSize: "16rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Shows after hovering for 400 ms, 20 px above the control, and hides when the pointer leaves. */
export const Hover: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Favorite" });
    await expect(button).toHaveAccessibleDescription("Add to favorites");
    await userEvent.hover(button);
    const tooltip = canvas.getByRole("tooltip", { hidden: true });
    await expect(tooltip).not.toBeVisible();
    await waitFor(() => expect(tooltip).toBeVisible());
    await waitFor(() =>
      expect(button.getBoundingClientRect().top - tooltip.getBoundingClientRect().bottom).toBeCloseTo(20, 0),
    );
    await userEvent.unhover(button);
    await waitFor(() => expect(tooltip).not.toBeVisible());
  },
};

/** Keyboard focus shows the tooltip; Esc hides it without moving focus. */
export const Keyboard: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Favorite" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    const tooltip = canvas.getByRole("tooltip", { hidden: true });
    await waitFor(() => expect(tooltip).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(tooltip).not.toBeVisible());
    await expect(button).toHaveFocus();
  },
};

/** Escape dismisses a hovered hint before it closes the flyout that contains it. */
export const InFlyout: Story = {
  args: { delay: 0 },
  render: (args) => (
    <Flyout title="Album options" trigger={<Button>Open options</Button>}>
      <Button>Rename</Button>
      <Tooltip {...args} />
    </Flyout>
  ),
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Open options" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const flyout = await canvas.findByRole("dialog", { name: "Album options" });
    const rename = canvas.getByRole("button", { name: "Rename" });
    await waitFor(() => expect(rename).toHaveFocus());
    await userEvent.hover(canvas.getByRole("button", { name: "Favorite" }));
    const tooltip = await canvas.findByRole("tooltip");
    expect(tooltip.matches(":popover-open")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(tooltip.matches(":popover-open")).toBe(false));
    expect(flyout.matches(":popover-open")).toBe(true);
    expect(rename).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(flyout.matches(":popover-open")).toBe(false));
    await waitFor(() => expect(flyout).not.toBeVisible());
    expect(trigger).toHaveFocus();
  },
};

const testDelay = 240;
const waitPastDelay = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, testDelay + 30);
  });

/** Esc cancels a delayed hint even before the hint reaches the top layer. */
export const DismissPending: Story = {
  args: { delay: testDelay },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button", { name: "Favorite" });
    const tooltip = canvas.getByRole("tooltip", { hidden: true });
    await userEvent.hover(button);
    await userEvent.keyboard("{Escape}");
    await waitPastDelay();
    await expect(tooltip).not.toBeVisible();

    await userEvent.unhover(button);
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitPastDelay();
    await expect(tooltip).not.toBeVisible();
    await expect(args.onOpenChange).not.toHaveBeenCalled();
    await expect(button).toHaveFocus();
  },
};

/** A hint saves while either keyboard focus or pointer hover still applies. */
export const MixedInput: Story = {
  args: { delay: testDelay },
  render: (args) => (
    <div className="sb-metro-actions">
      <Tooltip {...args} />
      <Button>Continue</Button>
    </div>
  ),
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Favorite" });
    const tooltip = canvas.getByRole("tooltip", { hidden: true });
    await userEvent.tab();
    await waitFor(() => expect(tooltip).toBeVisible());
    await userEvent.hover(button);
    await userEvent.unhover(button);
    await waitPastDelay();
    await expect(tooltip).toBeVisible();

    await userEvent.hover(tooltip);
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Continue" })).toHaveFocus();
    await waitPastDelay();
    await expect(tooltip).toBeVisible();
    await userEvent.unhover(tooltip);
    await waitFor(() => expect(tooltip).not.toBeVisible());
  },
};

/** A start-side hint is placed on the right in right-to-left layouts without sliding. */
export const RtlStart: Story = {
  globals: { locale: "ar", theme: "dark" },
  args: { placement: "start" },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Favorite" });
    await userEvent.hover(button);
    const tooltip = await canvas.findByRole("tooltip");
    await waitFor(() =>
      expect(tooltip.getBoundingClientRect().left - button.getBoundingClientRect().right).toBeCloseTo(20, 0),
    );
    await expect(getComputedStyle(tooltip).getPropertyValue("--metro-popup-from").trim()).toBe("0 0");
  },
};

const onFavorite = fn();

/** Press and hold shows the tooltip clear of the finger; lifting the finger hides it and does not click. */
export const PressAndHold: Story = {
  args: { trigger: (props) => <IconButton {...props} icon="favorite" label="Favorite" onClick={onFavorite} /> },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Favorite" });
    const tooltip = canvas.getByRole("tooltip", { hidden: true });
    const box = button.getBoundingClientRect();
    const at = { pointerType: "touch", isPrimary: true, pointerId: 7, clientX: box.left + 10, clientY: box.top + 10 };
    fireEvent.pointerDown(button, at);
    await waitFor(() => expect(tooltip).toBeVisible());
    await waitFor(() => expect(box.top - tooltip.getBoundingClientRect().bottom).toBeCloseTo(45, 0));
    fireEvent.pointerUp(button, { ...at, pointerId: 8, pointerType: "pen" });
    expect(tooltip.matches(":popover-open")).toBe(true);
    fireEvent.pointerUp(button, at);
    fireEvent.click(button, { detail: 1 });
    await waitFor(() => expect(tooltip).not.toBeVisible());
    await expect(onFavorite).not.toHaveBeenCalled();
  },
};

/** A pen press closes the hover hint before a hold opens it further from the trigger. */
export const PenHoverToHold: Story = {
  args: { delay: testDelay },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Favorite" });
    const tooltip = canvas.getByRole("tooltip", { hidden: true });
    const pen = { pointerType: "pen", isPrimary: true, pointerId: 8 };
    fireEvent.pointerOver(button, pen);
    await waitFor(() => expect(tooltip.matches(":popover-open")).toBe(true));
    expect(tooltip).toHaveAttribute("data-input", "mouse");

    fireEvent.pointerDown(button, pen);
    expect(tooltip.matches(":popover-open")).toBe(false);
    await waitFor(() => expect(tooltip.matches(":popover-open")).toBe(true));
    expect(tooltip).toHaveAttribute("data-input", "touch");
    fireEvent.pointerUp(button, pen);
    await waitFor(() => expect(tooltip).not.toBeVisible());
  },
};

function HoldCancellationExample(args: TooltipProps) {
  const [disabled, setDisabled] = useState(false);
  const [mounted, setMounted] = useState(true);
  return (
    <div className="sb-metro-actions">
      {mounted && <Tooltip {...args} disabled={disabled} />}
      <Button onClick={() => setDisabled((value) => !value)}>{disabled ? "Enable hint" : "Disable hint"}</Button>
      <Button onClick={() => setMounted(false)}>Remove hint</Button>
    </div>
  );
}

/** Pending hover and hold gestures end while disabled. Unmount also cancels a scheduled hold. */
export const CancelPendingInteraction: Story = {
  args: { delay: testDelay },
  render: (args) => <HoldCancellationExample {...args} />,
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button", { name: "Favorite" });
    const disable = canvas.getByRole("button", { name: "Disable hint" });
    const tooltip = canvas.getByRole("tooltip", { hidden: true });
    const touch = { pointerType: "touch", isPrimary: true, pointerId: 7 };

    await userEvent.hover(button);
    fireEvent.click(disable);
    await waitPastDelay();
    await expect(tooltip).not.toBeVisible();
    await userEvent.unhover(button);
    fireEvent.click(canvas.getByRole("button", { name: "Enable hint" }));

    fireEvent.pointerDown(button, touch);
    fireEvent.click(disable);
    await waitPastDelay();
    await expect(tooltip).not.toBeVisible();
    fireEvent.click(canvas.getByRole("button", { name: "Enable hint" }));

    fireEvent.pointerDown(button, { ...touch, pointerId: 8 });
    fireEvent.click(canvas.getByRole("button", { name: "Remove hint" }));
    await waitPastDelay();
    await expect(args.onOpenChange).not.toHaveBeenCalled();
    await expect(tooltip).not.toBeInTheDocument();
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  args: { defaultOpen: true },
  play: async ({ canvas }) => {
    const tooltip = await canvas.findByRole("tooltip");
    await expect(tooltip).toBeVisible();
    await expect(tooltip.getAnimations()).toHaveLength(0);

    const button = canvas.getByRole("button", { name: "Favorite" });
    const box = button.getBoundingClientRect();
    const hit = button.ownerDocument.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    await expect(button.contains(hit)).toBe(true);

    const browser = await import("vitest/browser").catch(() => null);
    if (!browser) return;
    const { innerWidth, innerHeight } = window;
    try {
      await browser.page.viewport(320, innerHeight);
      await waitFor(() => expect(button.closest(".sb-metro")?.getBoundingClientRect().width).toBeCloseTo(320, 0));
    } finally {
      await browser.page.viewport(innerWidth, innerHeight);
    }
  },
};
