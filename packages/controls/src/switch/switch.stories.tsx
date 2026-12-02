import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
import { Switch } from "./switch.js";
import type { SwitchProps } from "./switch.js";

const meta = {
  title: "Controls/Toggles/Switch",
  component: Switch,
  args: { label: "Location services", onCheckedChange: fn() },
  parameters: { layout: "padded" },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A click or Space toggles it; the state text follows. */
export const Default: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const control = canvas.getByRole("switch", { name: "Location services" });
    await expect(control).not.toBeChecked();
    await expect(canvas.getByText("Off")).toBeVisible();
    await expect(canvasElement.querySelector(".metro-switch-track")?.getAnimations()).toHaveLength(0);
    await userEvent.click(canvas.getByText("Off"));
    await expect(control).toBeChecked();
    await expect(canvas.getByText("On")).toBeVisible();
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(true);
    control.focus();
    await userEvent.keyboard(" ");
    await expect(control).not.toBeChecked();
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(false);
    await settled(canvasElement);
    const track = switchTrack(canvasElement);
    await expect(getComputedStyle(track).getPropertyValue("--metro-switch-offset")).toBe("0px");
  },
};

const switchTrack = (root: HTMLElement): HTMLElement => {
  const track = root.querySelector<HTMLElement>(".metro-switch-track");
  if (!track) throw new Error("No switch track");
  return track;
};

const touch = (target: HTMLElement, type: string, clientX: number, pointerId = 7): void => {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      pointerId,
      isPrimary: pointerId === 7,
      pointerType: "touch",
      button: 0,
      clientX,
    }),
  );
};

const dragThumb = (root: HTMLElement, distance: number): void => {
  const track = switchTrack(root);
  const box = track.getBoundingClientRect();
  const startX = distance > 0 ? box.left + 4 : box.right - 4;
  touch(track, "pointerdown", startX);
  for (let step = 1; step <= 4; step += 1) {
    touch(track, "pointermove", startX + (distance * step) / 4);
  }
  touch(track, "pointerup", startX + distance);
  track.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
};

/** Resolves once the thumb has finished settling, so the next gesture starts from rest. */
const settled = async (root: HTMLElement): Promise<void> => {
  const track = switchTrack(root);
  await waitFor(() => expect(track.getAnimations()).toHaveLength(0));
};

/** Dragging the thumb past the middle commits the new state; a short drag springs back. */
export const Drag: Story = {
  play: async ({ args, canvas, canvasElement, step }) => {
    const control = canvas.getByRole("switch", { name: "Location services" });
    await step("A long drag toward the end turns it on", async () => {
      dragThumb(canvasElement, 40);
      await waitFor(() => expect(control).toBeChecked());
      await expect(args.onCheckedChange).toHaveBeenCalledTimes(1);
      await settled(canvasElement);
    });
    await step("A drag back to the midpoint keeps it on", async () => {
      const track = switchTrack(canvasElement);
      const thumb = track.querySelector<HTMLElement>(".metro-switch-thumb");
      if (!thumb) throw new Error("No switch thumb");
      dragThumb(canvasElement, (thumb.clientWidth - track.offsetWidth) / 2);
      await waitFor(() => expect(canvasElement.querySelector(".metro-switch")).not.toHaveAttribute("data-dragging"));
      await expect(control).toBeChecked();
      await expect(args.onCheckedChange).toHaveBeenCalledTimes(1);
      await settled(canvasElement);
    });
    await step("A full drag back turns it off", async () => {
      dragThumb(canvasElement, -40);
      await waitFor(() => expect(control).not.toBeChecked());
    });
  },
};

/** Only the finger that starts a drag can commit it or cancel it. */
export const InterruptedDrag: Story = {
  play: async ({ args, canvas, canvasElement, step }) => {
    const control = canvas.getByRole("switch", { name: "Location services" });
    const track = switchTrack(canvasElement);
    const label = control.closest("label");
    const { left, right } = track.getBoundingClientRect();
    await step("Lifting a second finger leaves the first finger in control", async () => {
      touch(track, "pointerdown", left);
      touch(track, "pointermove", right);
      await waitFor(() => expect(label).toHaveAttribute("data-dragging"));
      touch(track, "pointerdown", left, 8);
      touch(track, "pointerup", left, 8);
      touch(track, "pointerup", right);
      await waitFor(() => expect(control).toBeChecked());
      await expect(control).toHaveFocus();
      await expect(label).not.toHaveAttribute("data-dragging");
      await expect(args.onCheckedChange).toHaveBeenCalledTimes(1);
      await expect(args.onCheckedChange).toHaveBeenLastCalledWith(true);
      await settled(canvasElement);
    });
    await step("Losing capture returns the thumb to its last committed state", async () => {
      touch(track, "pointerdown", right);
      touch(track, "pointermove", left);
      await waitFor(() => expect(label).toHaveAttribute("data-dragging"));
      touch(track, "lostpointercapture", left);
      await waitFor(() => expect(label).not.toHaveAttribute("data-dragging"));
      await expect(control).toBeChecked();
      await expect(args.onCheckedChange).toHaveBeenCalledTimes(1);
    });
  },
};

export const On: Story = {
  args: { defaultChecked: true, onLabel: "Visible", offLabel: "Hidden", label: "Show my status" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("switch", { name: "Show my status" })).toBeChecked();
    await expect(canvas.getByText("Visible")).toBeVisible();
  },
};

/** Phone: the state text in large Light type on the start side, the switch at the end edge. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const control = canvas.getByRole("switch", { name: "Location services" });
    await userEvent.click(canvas.getByText("Location services"));
    await expect(control).toBeChecked();
    const track = canvasElement.querySelector(".metro-switch-track")?.getBoundingClientRect();
    const frame = canvasElement.querySelector(".metro-switch")?.getBoundingClientRect();
    await expect(Math.abs((track?.right ?? 0) - (frame?.right ?? 0))).toBeLessThan(2);
  },
};

/** A native checkbox: it submits with its form and resets with it. */
export const InAForm: Story = {
  args: { name: "location", label: "Location services" },
  render: (args) => (
    <form style={{ display: "grid", gap: "1.25rem", justifyItems: "start" }}>
      <Switch {...args} />
      <Button type="reset">Reset</Button>
    </form>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const control = canvas.getByRole("switch", { name: "Location services" });
    await userEvent.click(control);
    const form = canvasElement.querySelector("form");
    await expect(new FormData(form ?? undefined).get("location")).toBe("on");
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await expect(control).not.toBeChecked();
    await waitFor(() => expect(canvas.getByText("Off")).toBeVisible());
  },
};

function ControlledForm({ onCheckedChange, ...args }: SwitchProps): ReactElement {
  const [checked, setChecked] = useState(false);
  return (
    <form style={{ display: "grid", gap: "1.25rem", justifyItems: "start" }}>
      <Switch
        {...args}
        checked={checked}
        onCheckedChange={(next) => {
          setChecked(next);
          onCheckedChange?.(next);
        }}
      />
      <Button type="reset">Reset</Button>
    </form>
  );
}

/** Reset leaves a controlled switch in the state set by its owner. */
export const ControlledInAForm: Story = {
  args: { name: "location" },
  render: (args) => <ControlledForm {...args} />,
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const control = canvas.getByRole("switch", { name: "Location services" });
    await userEvent.click(canvas.getByText("Off"));
    await expect(control).toBeChecked();
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await expect(control).toBeChecked();
    await expect(canvas.getByText("On")).toBeVisible();
    await expect(new FormData(canvasElement.querySelector("form") ?? undefined).get("location")).toBe("on");
    await expect(args.onCheckedChange).toHaveBeenCalledTimes(1);
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(true);
  },
};

export const Disabled: Story = {
  args: { disabled: true, defaultChecked: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("switch", { name: "Location services" })).toBeDisabled();
  },
};

/** A disabled fieldset also disables the drag control and omits the value from submission. */
export const DisabledFieldset: Story = {
  args: { defaultChecked: true, name: "location" },
  render: (args) => (
    <form>
      <fieldset disabled>
        <legend>Privacy</legend>
        <Switch {...args} />
      </fieldset>
    </form>
  ),
  play: async ({ args, canvas, canvasElement }) => {
    const control = canvas.getByRole("switch", { name: "Location services" });
    const track = switchTrack(canvasElement);
    const { left, right } = track.getBoundingClientRect();
    await expect(control).toBeDisabled();
    touch(track, "pointerdown", right);
    touch(track, "pointermove", left);
    await new Promise(requestAnimationFrame);
    await expect(control.closest("label")).not.toHaveAttribute("data-dragging");
    touch(track, "pointerup", left);
    await expect(control).toBeChecked();
    await expect(new FormData(canvasElement.querySelector("form") ?? undefined).has("location")).toBe(false);
    await expect(args.onCheckedChange).not.toHaveBeenCalled();
  },
};

/** Read-only settings can be focused and submitted but cannot be changed. */
export const ReadOnly: Story = {
  args: { readOnly: true, defaultChecked: true, name: "location" },
  render: (args) => (
    <form>
      <Switch {...args} />
    </form>
  ),
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const control = canvas.getByRole("switch", { name: "Location services" });
    await expect(control).toHaveAttribute("aria-readonly", "true");
    await expect(canvas.getByText("Location services")).toHaveStyle({ cursor: "default" });
    await userEvent.click(canvas.getByText("Location services"));
    await expect(control).toBeChecked();
    control.focus();
    await userEvent.keyboard(" ");
    await expect(control).toHaveFocus();
    await expect(control).toBeChecked();
    await expect(new FormData(canvasElement.querySelector("form") ?? undefined).get("location")).toBe("on");
    await expect(args.onCheckedChange).not.toHaveBeenCalled();
  },
};
