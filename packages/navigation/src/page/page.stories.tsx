import { Button, Text } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect, fn } from "storybook/test";
import { Page } from "./page.js";

/** A fixed-size app window: the page's breakpoints follow the space available to the app. */
function Window({ width, children }: { width: number; children: ReactNode }) {
  return (
    <div data-window="" style={{ container: "metro / inline-size", inlineSize: width, maxInlineSize: "none" }}>
      {children}
    </div>
  );
}

/** Offset of an element from the window's top-left corner, and the baseline of its first line. */
function measure(canvasElement: HTMLElement, selector: string) {
  const frame = canvasElement.querySelector<HTMLElement>("[data-window]");
  const element = canvasElement.querySelector<HTMLElement>(selector);
  if (!frame || !element) throw new Error(`Missing ${selector}`);
  const origin = frame.getBoundingClientRect();
  const marker = document.createElement("span");
  marker.style.cssText = "display:inline-block;inline-size:0;block-size:0";
  element.prepend(marker);
  const box = element.getBoundingClientRect();
  const baseline = marker.getBoundingClientRect().top - origin.top;
  marker.remove();
  return { left: box.left - origin.left, right: origin.right - box.right, top: box.top - origin.top, baseline };
}

const meta = {
  title: "Navigation/Page",
  component: Page,
  args: { title: "Library", children: null },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Page>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = (
  <Text as="p" style={{ maxInlineSize: "40rem" }}>
    Photos from your devices and the places you have been. Pick a section to see everything in it.
  </Text>
);

/** Wide view (1366 px): title at x = 120 with its baseline at y = 100; content from y = 140. */
export const Wide: Story = {
  args: { children: body },
  render: (args) => (
    <Window width={1366}>
      <Page {...args} />
    </Window>
  ),
  play: async ({ canvasElement, canvas }) => {
    await document.fonts.ready;
    const title = measure(canvasElement, ".metro-page-title");
    expect(title.left).toBe(120);
    expect(title.baseline).toBeCloseTo(100, 0);
    expect(measure(canvasElement, ".metro-page-content").top).toBe(140);
    await expect(canvas.getByRole("heading", { level: 1, name: "Library" })).toHaveAttribute("tabindex", "-1");
  },
};

/** The Back button sits in the margin left of the title guide; the title stays at x = 120. */
export const WithBack: Story = {
  args: { title: "Albums", back: { label: "Back", onBack: fn() }, children: body },
  render: (args) => (
    <Window width={1366}>
      <Page {...args} />
    </Window>
  ),
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    expect(measure(canvasElement, ".metro-page-title").left).toBe(120);
    const back = canvas.getByRole("button", { name: "Back" });
    const frame = canvasElement.querySelector("[data-window]")?.getBoundingClientRect();
    expect(back.getBoundingClientRect().right).toBeLessThanOrEqual((frame?.left ?? 0) + 120 - 20 + 1);
    await userEvent.click(back);
    const back$ = args.back;
    if (back$ && "onBack" in back$) await expect(back$.onBack).toHaveBeenCalledOnce();
  },
};

/** Medium view (1024 px): 60 px margins, 48 px title. */
export const Medium: Story = {
  args: { utilities: <Button>Settings</Button>, children: body },
  render: (args) => (
    <Window width={1024}>
      <Page {...args} />
    </Window>
  ),
  play: async ({ canvasElement, canvas }) => {
    expect(measure(canvasElement, ".metro-page-title").left).toBe(60);
    expect(measure(canvasElement, ".metro-page-content").top).toBe(120);
    const settings = canvas.getByRole("button", { name: "Settings" }).getBoundingClientRect();
    const frame = canvasElement.querySelector("[data-window]")?.getBoundingClientRect();
    expect(Math.round((frame?.right ?? 0) - settings.right)).toBe(60);
  },
};

/** Narrow view (320 px): 20 px margins, the title wraps instead of overflowing. */
export const Narrow: Story = {
  args: { title: "Photos from the coast", back: { label: "Back", onBack: fn() }, children: body },
  render: (args) => (
    <Window width={320}>
      <Page {...args} />
    </Window>
  ),
  play: async ({ canvasElement }) => {
    expect(measure(canvasElement, ".metro-page-title").left).toBe(20 + 48 + 10);
    expect(measure(canvasElement, ".metro-page-content > *").left).toBe(20);
    const frame = canvasElement.querySelector<HTMLElement>("[data-window]");
    expect(frame?.scrollWidth).toBe(320);
  },
};

/** Right to left: the title guide mirrors to the end edge. */
export const RightToLeft: Story = {
  args: { title: "مكتبة الصور", back: { label: "رجوع", onBack: fn() }, children: body },
  render: (args) => (
    <div dir="rtl">
      <Window width={1366}>
        <Page {...args} />
      </Window>
    </div>
  ),
  play: async ({ canvasElement }) => {
    expect(measure(canvasElement, ".metro-page-title").right).toBe(120);
  },
};

/** Phone: small capitals application title and a large page title on the 24 px guide; no on-screen Back. */
export const Phone: Story = {
  args: { appTitle: "Contoso photos", title: "albums", back: { label: "Back", onBack: fn() }, children: body },
  parameters: { platform: "phone" },
  play: async ({ canvas }) => {
    const app = canvas.getByText("Contoso photos");
    await expect(app).toHaveStyle({ textTransform: "uppercase" });
    await expect(canvas.queryByRole("button", { name: "Back" })).toBeNull();
    const heading = canvas.getByRole("heading", { level: 1, name: "albums" });
    const provider = heading.closest(".metro-provider")?.getBoundingClientRect();
    const wp = (provider?.width ?? 400) / 480;
    expect(Math.abs(app.getBoundingClientRect().left - (provider?.left ?? 0) - 24 * wp)).toBeLessThan(1);
  },
};

/** A new page key brings the content in against the reading direction. */
export const PageChange: Story = {
  args: { pageKey: "one", children: body },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("[data-metro-page-content]")).not.toBeNull();
  },
};
