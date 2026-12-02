import { Button, Text } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactNode } from "react";
import { expect, fn } from "storybook/test";

import { Page, PageHeader } from "./page.js";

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
    expect(back.getBoundingClientRect().width).toBeGreaterThanOrEqual(48);
    expect(back.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
    back.focus();
    await userEvent.keyboard("{Enter}");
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
  play: ({ canvasElement, canvas }) => {
    expect(measure(canvasElement, ".metro-page-title").left).toBe(60);
    expect(measure(canvasElement, ".metro-page-content").top).toBe(120);
    const settings = canvas.getByRole("button", { name: "Settings" }).getBoundingClientRect();
    const frame = canvasElement.querySelector("[data-window]")?.getBoundingClientRect();
    expect(Math.round((frame?.right ?? 0) - settings.right)).toBe(60);
  },
};

function UnavailableBack(): null {
  return null;
}

/** An unavailable Back action and no utilities leave the full title guide available. */
export const MediumWithoutUtilities: Story = {
  args: { title: "Finding photos on the coast", back: <UnavailableBack />, children: body },
  render: (args) => (
    <Window width={1024}>
      <Page {...args} />
    </Window>
  ),
  play: async ({ canvasElement, canvas }) => {
    await document.fonts.ready;
    const title = canvas.getByRole("heading", { level: 1 });
    expect(measure(canvasElement, ".metro-page-title").left).toBe(60);
    expect(title.getBoundingClientRect().width).toBeGreaterThan(500);
    expect(measure(canvasElement, ".metro-page-content").top).toBe(120);
  },
};

export const MediumWrappedTitleWithBack: Story = {
  args: {
    title: "Finding all the photos from our long trip along the coast",
    back: { label: "Back", onBack: fn() },
    children: body,
  },
  render: (args) => (
    <Window width={1024}>
      <Page {...args} />
    </Window>
  ),
  play: async ({ canvasElement, canvas }) => {
    await document.fonts.ready;
    const title = measure(canvasElement, ".metro-page-title");
    expect(title.left).toBe(60 + 48 + 10);
    expect(title.right).toBeGreaterThanOrEqual(60);
    const heading = canvas.getByRole("heading", { level: 1 }).getBoundingClientRect();
    expect(canvas.getByText(/Photos from your devices/u).getBoundingClientRect().top).toBeGreaterThanOrEqual(
      heading.bottom,
    );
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
  play: ({ canvasElement }) => {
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
  play: ({ canvasElement }) => {
    expect(measure(canvasElement, ".metro-page-title").right).toBe(120);
    const glyph = canvasElement.querySelector(".metro-page-back svg");
    if (!glyph) throw new Error("Missing Back glyph");
    expect(getComputedStyle(glyph).scale).toBe("-1 1");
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

/** The phone header shares the content guide in both writing directions. */
export const RightToLeftPhone: Story = {
  args: {
    appTitle: "صور كونتوسو",
    title: "ألبومات الرحلات مع الأصدقاء والعائلة",
    children: <Text>صور من أجهزتك والأماكن التي زرتها.</Text>,
  },
  globals: { locale: "ar" },
  parameters: { platform: "phone" },
  play: ({ canvas }) => {
    const main = canvas.getByRole("main");
    const app = canvas.getByText("صور كونتوسو");
    const heading = canvas.getByRole("heading", { level: 1 });
    const frame = main.getBoundingClientRect();
    const appStart = frame.right - app.getBoundingClientRect().right;
    const headingStart = frame.right - heading.getBoundingClientRect().right;

    expect(appStart).toBeCloseTo((24 * frame.width) / 480, 0);
    expect(headingStart).toBeCloseTo((21 * frame.width) / 480, 0);
    expect(heading.getBoundingClientRect().left).toBeGreaterThanOrEqual(frame.left - 0.1);
  },
};

/** A custom page can use the same heading and Back control without a Page wrapper. */
export const StandaloneHeader: Story = {
  args: { back: { label: "Back", onBack: fn() } },
  render: ({ title, back }) => (
    <Window width={1366}>
      <main>
        <PageHeader title={title} back={back} />
      </main>
    </Window>
  ),
  play: async ({ canvasElement, canvas, userEvent, args }) => {
    await document.fonts.ready;
    const title = measure(canvasElement, ".metro-page-title");
    expect(title.left).toBe(120);
    expect(title.baseline).toBeCloseTo(100, 0);
    await userEvent.click(canvas.getByRole("button", { name: "Back" }));
    if (args.back && "onBack" in args.back) await expect(args.back.onBack).toHaveBeenCalledOnce();
  },
};

const pages = ["Library", "Albums", "Photos"] as const;

function PageChangeDemo({ animate = true }: { animate?: boolean | undefined }) {
  const [index, setIndex] = useState(0);
  const title = pages[index] ?? pages[0];
  const next = () => setIndex((previous) => (previous + 1) % pages.length);
  return (
    <Page title={title} pageKey={title} animate={animate} utilities={<Button onClick={next}>Next section</Button>}>
      <Button onClick={next}>Open next page</Button>
    </Page>
  );
}

/** A new page key brings the content in against the reading direction. */
export const PageChange: Story = {
  render: ({ animate }) => (
    <Window width={320}>
      <PageChangeDemo animate={animate} />
    </Window>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const frame = canvasElement.querySelector("[data-window]");
    const header = frame?.querySelector(".metro-page-header");
    const content = frame?.querySelector(".metro-page-content");
    if (!frame || !header || !content) throw new Error("Missing page layout");
    expect(header.getAnimations()).toHaveLength(0);
    expect(content.getAnimations()).toHaveLength(0);

    canvas.getByRole("button", { name: "Open next page" }).focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("heading", { level: 1, name: "Albums" })).toHaveFocus();
    expect(frame.scrollWidth).toBe(frame.clientWidth);

    const running = header.getAnimations();
    const reducesMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducesMotion) {
      expect(running).toHaveLength(0);
    } else {
      expect(running.length).toBeGreaterThan(0);
      // Interrupt a known frame without relying on how many frames rendered during the input.
      for (const animation of running) {
        animation.pause();
        animation.currentTime = 220;
      }
    }

    const next = canvas.getByRole("button", { name: "Next section" });
    next.focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("heading", { level: 1, name: "Photos" })).toBeInTheDocument();
    await expect(next).toHaveFocus();
    expect(running.every((animation) => animation.playState === "idle")).toBe(true);
    expect(frame.scrollWidth).toBe(frame.clientWidth);
  },
};

/** Sites that animate the route themselves still retain a valid focus target. */
export const WithoutMotion: Story = {
  args: { animate: false },
  render: ({ animate }) => <PageChangeDemo animate={animate} />,
  play: async ({ canvas, userEvent }) => {
    canvas.getByRole("button", { name: "Open next page" }).focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("heading", { level: 1, name: "Albums" })).toHaveFocus();
    expect(canvas.getByRole("main").getAnimations({ subtree: true })).toHaveLength(0);
  },
};
