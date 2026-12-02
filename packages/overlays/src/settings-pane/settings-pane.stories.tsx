import { Button, Checkbox, Switch, Text } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, spyOn, userEvent, waitFor } from "storybook/test";

import { Dialog } from "../dialog/dialog.js";
import { Flyout } from "../flyout/flyout.js";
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
      <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
        <Text>Photos sync over Wi-Fi only.</Text>
        <Checkbox label="Include videos" defaultChecked />
      </div>
    ),
  },
  argTypes: { width: { control: "inline-radio", options: ["narrow", "wide"] } },
  parameters: { controls: { exclude: ["trigger", "children", "icon"] } },
} satisfies Meta<typeof SettingsPane>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Slides in at the end edge at 346 px, full height; Back and Esc close it and focus returns. */
export const Narrow: Story = {
  play: async ({ canvas, step }) => {
    const trigger = canvas.getByRole("button", { name: "Settings" });
    const closedPane = canvas.getByRole("dialog", { hidden: true });
    expect(closedPane).not.toBeVisible();
    expect(closedPane.getAnimations()).toHaveLength(0);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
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
      expect(trigger).toHaveFocus();
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });
  },
};

const onBack = fn();

/** 646 px wide; Back runs `onBack`, for example to return to a list of settings. */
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
    const pane = await canvas.findByRole("dialog", { name: "Options" });
    const frame = pane.closest<HTMLElement>(".metro-provider");
    if (!frame) throw new Error("Expected a framed phone story.");
    const checkBounds = (): void => {
      const expected = frame.getBoundingClientRect();
      const actual = pane.getBoundingClientRect();
      expect(actual.left).toBeCloseTo(expected.left, 0);
      expect(actual.width).toBeCloseTo(expected.width, 0);
      expect(actual.height).toBeCloseTo(expected.height, 0);
    };
    checkBounds();
    try {
      frame.style.inlineSize = "16rem";
      frame.style.blockSize = "15rem";
      await waitFor(checkBounds);
      expect(canvas.getByRole("button", { name: "Back" })).toHaveFocus();
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        await userEvent.keyboard("{Escape}");
        const leaving = pauseSlide(pane, 0);
        try {
          frame.style.inlineSize = "18rem";
          frame.style.blockSize = "19rem";
          await waitFor(checkBounds);
        } finally {
          leaving.play();
        }
        await waitFor(() => expect(pane).not.toBeVisible());
      }
    } finally {
      frame.style.removeProperty("inline-size");
      frame.style.removeProperty("block-size");
    }
  },
};

const localizedTitle = "إعدادات مزامنة الصور ومقاطع الفيديو على الشبكات اللاسلكية";
const videoSetting = "تضمين مقاطع الفيديو";

/** The title and controls fit a narrow right-to-left window, with settings scrolling below the header. */
export const NarrowRtl: Story = {
  globals: { locale: "ar" },
  args: {
    title: localizedTitle,
    defaultOpen: true,
    style: { inlineSize: "min(100%, 320px)", blockSize: "min(100dvh, 360px)" },
    children: (
      <div style={{ display: "grid", gap: "20px" }}>
        <Text>يمكنك مزامنة مكتبة الصور مع أجهزتك الأخرى.</Text>
        <Text>تتزامن الصور تلقائيًا عند الاتصال بشبكة لاسلكية.</Text>
        <Text>تظل الملفات الأصلية محفوظة على هذا الجهاز.</Text>
        <Text>قد تستغرق المزامنة وقتًا أطول مع الملفات الكبيرة.</Text>
        <Switch label={videoSetting} onLabel="تشغيل" offLabel="إيقاف" />
      </div>
    ),
  },
  play: async ({ canvas }) => {
    const pane = await canvas.findByRole("dialog", { name: localizedTitle });
    const title = canvas.getByRole("heading", { name: localizedTitle });
    const header = title.parentElement;
    const content = header?.nextElementSibling;
    if (!header || !content) throw new Error("Expected the settings header and its scrollable content.");
    const paneBounds = pane.getBoundingClientRect();
    const titleBounds = title.getBoundingClientRect();
    const headerStyles = getComputedStyle(header);
    expect(headerStyles.direction).toBe("rtl");
    expect(headerStyles.paddingInlineStart).toBe("31px");
    expect(headerStyles.paddingInlineEnd).toBe("40px");
    expect(titleBounds.left).toBeGreaterThanOrEqual(paneBounds.left);
    expect(titleBounds.right).toBeLessThanOrEqual(paneBounds.right);
    expect(titleBounds.height).toBeGreaterThan(Number(getComputedStyle(title).lineHeight.replace("px", "")));
    expect(title.scrollWidth).toBe(title.clientWidth);
    expect(pane.scrollWidth).toBe(pane.clientWidth);

    const setting = canvas.getByRole("switch", { name: videoSetting });
    const label = canvas.getByText(videoSetting);
    expect(label.getBoundingClientRect().bottom).toBeGreaterThan(paneBounds.bottom);
    content.scrollTop = content.scrollHeight;
    expect(content.scrollTop).toBeGreaterThan(0);
    await userEvent.tab();
    expect(setting).toHaveFocus();
    expect(label.getBoundingClientRect().bottom).toBeLessThanOrEqual(paneBounds.bottom);
    expect(title.getBoundingClientRect().top).toBe(titleBounds.top);
    await userEvent.keyboard(" ");
    expect(setting).toBeChecked();

    const switchField = label.closest("label");
    if (!switchField) throw new Error("Expected a visible switch label and control.");
    pane.style.blockSize = "100px";
    expect(header.getBoundingClientRect().height).toBeGreaterThan(pane.clientHeight);
    expect(content.clientHeight).toBeGreaterThanOrEqual(switchField.getBoundingClientRect().height);
    switchField.scrollIntoView({ block: "nearest" });
    const shortPane = pane.getBoundingClientRect();
    const switchBounds = switchField.getBoundingClientRect();
    expect(switchBounds.top).toBeGreaterThanOrEqual(shortPane.top);
    expect(switchBounds.bottom).toBeLessThanOrEqual(shortPane.bottom);
  },
};

export const NestedFlyout: Story = {
  args: {
    children: (
      <Flyout title="Sync details" trigger={(props) => <Button {...props}>Show details</Button>}>
        <Button>Review settings</Button>
      </Flyout>
    ),
  },
  play: async ({ canvas }) => {
    const settings = canvas.getByRole("button", { name: "Settings" });
    await userEvent.click(settings);
    const pane = await canvas.findByRole("dialog", { name: "Options" });
    await waitFor(() => expect(pane.getAnimations()).toHaveLength(0));
    const details = canvas.getByRole("button", { name: "Show details" });
    await userEvent.tab();
    expect(details).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const review = await canvas.findByRole("button", { name: "Review settings" });
    await waitFor(() => expect(review).toHaveFocus());
    await waitFor(() => expect(details).toHaveAttribute("aria-expanded", "true"));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(details).toHaveFocus());
    expect(pane).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(pane).not.toBeVisible());
    expect(settings).toHaveFocus();
  },
};

const onPaneClose = fn();
const onConfirmationClose = fn();

export const NestedDialog: Story = {
  args: {
    onClose: onPaneClose,
    children: (
      <Dialog
        title="Reset preferences?"
        onClose={onConfirmationClose}
        trigger={(props) => <Button {...props}>Reset preferences</Button>}
      >
        The original preferences will be restored.
      </Dialog>
    ),
  },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Settings" });
    await userEvent.click(trigger);
    const pane = await canvas.findByRole("dialog", { name: "Options" });
    await waitFor(() => expect(pane.getAnimations()).toHaveLength(0));
    const reset = canvas.getByRole("button", { name: "Reset preferences" });
    await userEvent.click(reset);
    await canvas.findByRole("dialog", { name: "Reset preferences?" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(onConfirmationClose).toHaveBeenCalledOnce());
    await expect(onPaneClose).not.toHaveBeenCalled();
    await expect(pane).toBeVisible();
    await expect(reset).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(onPaneClose).toHaveBeenCalledOnce());
    await expect(trigger).toHaveFocus();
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

export const ReduceMotionDuringExit: Story = {
  args: { defaultOpen: true },
  play: async ({ canvas }) => {
    const query = "(prefers-reduced-motion: reduce)";
    const matchMedia = window.matchMedia.bind(window);
    const preference = matchMedia(query);
    if (preference.matches) return;
    const mock = spyOn(window, "matchMedia").mockImplementation((media) =>
      media === query ? preference : matchMedia(media),
    );
    try {
      const pane = canvas.getByRole("dialog", { name: "Options" });
      await userEvent.keyboard("{Escape}");
      pauseSlide(pane, 70);
      Object.defineProperty(preference, "matches", { configurable: true, value: true });
      preference.dispatchEvent(new MediaQueryListEvent("change", { media: query, matches: true }));
      await waitFor(() => expect(pane).not.toHaveAttribute("open"));
      expect(pane.getAnimations()).toHaveLength(0);
    } finally {
      mock.mockRestore();
    }
  },
};

/** Esc during entrance and reopening during exit both continue from the current position. */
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
    const trigger = canvas.getByRole("button", { name: "Settings" });
    fireEvent.click(trigger);
    const pane = await canvas.findByRole("dialog", { name: "Options" });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const entering = pauseSlide(pane, 60);
      const entranceX = pane.getBoundingClientRect().left;
      await userEvent.keyboard("{Escape}");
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
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(pane).not.toBeVisible());
    expect(trigger).toHaveFocus();
  },
};
