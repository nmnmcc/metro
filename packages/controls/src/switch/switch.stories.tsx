import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { Button } from "../button/button.js";
import { Switch } from "./switch.js";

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
  play: async ({ args, canvas, userEvent }) => {
    const control = canvas.getByRole("switch", { name: "Location services" });
    await expect(control).not.toBeChecked();
    await expect(canvas.getByText("Off")).toBeVisible();
    await userEvent.click(canvas.getByText("Off"));
    await expect(control).toBeChecked();
    await expect(canvas.getByText("On")).toBeVisible();
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard(" ");
    await expect(control).not.toBeChecked();
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(false);
  },
};

const dragThumb = (root: HTMLElement, distance: number): void => {
  const track = root.querySelector<HTMLElement>(".metro-switch-track");
  const label = root.querySelector<HTMLElement>(".metro-switch");
  if (!track || !label) throw new Error("No switch");
  const box = track.getBoundingClientRect();
  const y = box.top + box.height / 2;
  const startX = distance > 0 ? box.left + 4 : box.right - 4;
  const init = { bubbles: true, pointerId: 7, isPrimary: true, pointerType: "touch", button: 0, clientY: y };
  track.dispatchEvent(new PointerEvent("pointerdown", { ...init, clientX: startX }));
  for (let step = 1; step <= 4; step += 1) {
    track.dispatchEvent(new PointerEvent("pointermove", { ...init, clientX: startX + (distance * step) / 4 }));
  }
  track.dispatchEvent(new PointerEvent("pointerup", { ...init, clientX: startX + distance }));
  track.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
};

/** Resolves once the thumb has finished settling, so the next gesture starts from rest. */
const settled = async (root: HTMLElement): Promise<void> => {
  const track = root.querySelector<HTMLElement>(".metro-switch-track");
  await waitFor(() => expect(track?.getAnimations().length ?? 0).toBe(0));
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
    await step("A drag back less than halfway keeps it on", async () => {
      dragThumb(canvasElement, -14);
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

export const Disabled: Story = {
  args: { disabled: true, defaultChecked: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("switch", { name: "Location services" })).toBeDisabled();
  },
};
