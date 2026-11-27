import { Button, Text } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor } from "storybook/test";
import { SettingsPane } from "./settings-pane.js";

const meta = {
  title: "Overlays/SettingsPane",
  component: SettingsPane,
  args: {
    title: "Options",
    width: "narrow",
    icon: <Icon name="image" />,
    onOpenChange: fn(),
    trigger: (props) => <Button {...props}>Settings</Button>,
    children: (
      <>
        <Text>Photos sync over Wi-Fi only.</Text>
        <label style={{ display: "flex", gap: "0.625rem", marginBlockStart: "1.25rem" }}>
          <input type="checkbox" defaultChecked /> Include videos
        </label>
      </>
    ),
  },
  argTypes: { width: { control: "inline-radio", options: ["narrow", "wide"] } },
  parameters: { controls: { exclude: ["trigger", "children", "icon"] } },
} satisfies Meta<typeof SettingsPane>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Slides in at the end edge at 346px, full height; Back and Esc close it and focus returns. */
export const Narrow: Story = {
  play: async ({ canvas, step }) => {
    const trigger = canvas.getByRole("button", { name: "Settings" });
    await step("Opens at the end edge with focus on Back", async () => {
      await userEvent.click(trigger);
      const pane = await canvas.findByRole("dialog", { name: "Options" });
      await waitFor(() => expect(pane.getAnimations().length).toBe(0));
      const box = pane.getBoundingClientRect();
      await expect(box.width).toBe(346);
      await expect(box.height).toBeCloseTo(window.innerHeight, 0);
      const rtl = getComputedStyle(pane).direction === "rtl";
      await expect(rtl ? box.left : window.innerWidth - box.right).toBeCloseTo(0, 0);
      await waitFor(() => expect(canvas.getByRole("button", { name: "Back" })).toHaveFocus());
    });
    await step("Back closes it", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Back" }));
      await waitFor(() => expect(canvas.getByRole("dialog", { hidden: true })).not.toBeVisible());
      await waitFor(() => expect(trigger).toHaveFocus());
    });
    await step("Esc closes it", async () => {
      await userEvent.click(trigger);
      await waitFor(() => expect(canvas.getByRole("dialog", { name: "Options" })).toBeVisible());
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(canvas.getByRole("dialog", { hidden: true })).not.toBeVisible());
    });
  },
};

const onBack = fn();

/** 646px wide; Back runs `onBack`, for example to return to a list of settings. */
export const Wide: Story = {
  args: { width: "wide", title: "Account", onBack, defaultOpen: true },
  play: async ({ canvas }) => {
    const pane = await canvas.findByRole("dialog", { name: "Account" });
    expect(pane.getAnimations()).toHaveLength(0);
    await expect(pane.getBoundingClientRect().width).toBe(646);
    await userEvent.click(canvas.getByRole("button", { name: "Back" }));
    await expect(onBack).toHaveBeenCalledOnce();
    await expect(pane).toBeVisible();
  },
};

/** Clicking outside the pane closes it (light dismiss). */
export const LightDismiss: Story = {
  args: { defaultOpen: true },
  play: async ({ canvas }) => {
    const pane = await canvas.findByRole("dialog", { name: "Options" });
    await waitFor(() => expect(pane.getAnimations().length).toBe(0));
    const box = pane.getBoundingClientRect();
    const rtl = getComputedStyle(pane).direction === "rtl";
    await userEvent.pointer({
      keys: "[MouseLeft]",
      target: pane,
      coords: { clientX: rtl ? box.right + 40 : box.left - 40, clientY: 40 },
    });
    await waitFor(() => expect(pane).not.toBeVisible());
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  args: { defaultOpen: true },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByRole("dialog", { name: "Options" })).toBeVisible());
  },
};

function pauseSlide(pane: HTMLElement, time: number): Animation {
  const slide = pane
    .getAnimations()
    .find(
      (animation) =>
        animation.effect instanceof KeyframeEffect &&
        animation.effect.getKeyframes().some((frame) => "translate" in frame),
    );
  if (!slide) throw new Error("Expected an active panel slide.");
  slide.pause();
  slide.currentTime = time;
  return slide;
}

/** Back during entrance and reopening during exit both continue from the current position. */
export const Interrupted: Story = {
  args: { onOpenChange: fn() },
  render: function Render(args) {
    const [open, setOpen] = useState(false);
    return (
      <SettingsPane
        {...args}
        open={open}
        onOpenChange={(next) => {
          args.onOpenChange?.(next);
          setOpen(next);
        }}
      >
        <Button onClick={() => setOpen(true)}>Reopen pane</Button>
      </SettingsPane>
    );
  },
  play: async ({ args, canvas }) => {
    fireEvent.click(canvas.getByRole("button", { name: "Settings" }));
    const pane = await canvas.findByRole("dialog", { name: "Options" });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const entering = pauseSlide(pane, 60);
      const entranceX = pane.getBoundingClientRect().left;
      fireEvent.click(canvas.getByRole("button", { name: "Back" }));
      await waitFor(() => expect(entering.playState).toBe("idle"));
      const leaving = pauseSlide(pane, 0);
      expect(pane.getBoundingClientRect().left).toBeCloseTo(entranceX, 0);
      leaving.currentTime = 110;
      const exitX = pane.getBoundingClientRect().left;
      fireEvent.click(canvas.getByRole("button", { name: "Reopen pane" }));
      await waitFor(() => expect(leaving.playState).toBe("idle"));
      const resumed = pauseSlide(pane, 0);
      expect(pane.getBoundingClientRect().left).toBeCloseTo(exitX, 0);
      resumed.play();
      await waitFor(() => expect(pane.getAnimations()).toHaveLength(0));
      expect(args.onOpenChange).toHaveBeenCalledTimes(2);
    }
    expect(pane).toHaveAttribute("open");
    expect(pane.style.translate).toBe("");
  },
};
