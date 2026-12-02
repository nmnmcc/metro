import { Button, Link, Text } from "@nmnmcc/metro-controls";
import { MetroProvider } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CSSProperties } from "react";
import { useState } from "react";
import { expect, fireEvent, fn, waitFor } from "storybook/test";

import { Panorama, PanoramaSection } from "./panorama.js";

const background =
  "linear-gradient(100deg, color-mix(in srgb, var(--metro-accent) 45%, var(--metro-canvas)) 0%, var(--metro-canvas) 45%, color-mix(in srgb, var(--metro-accent) 30%, var(--metro-canvas)) 100%)";

const block: CSSProperties = {
  display: "grid",
  alignContent: "end",
  padding: 8,
  color: "var(--metro-on-accent)",
  background: "var(--metro-accent)",
  textDecoration: "none",
};

const sections = [
  <PanoramaSection key="collection" value="collection" header="collection">
    <ul style={{ display: "grid", gap: 12, margin: 0, padding: 0, listStyle: "none" }}>
      {["artists", "albums", "songs", "playlists", "genres"].map((name) => (
        <li key={name}>
          <Link href={`#${name}`} className="metro-type--subheader" style={{ color: "var(--metro-text)" }}>
            {name}
          </Link>
        </li>
      ))}
    </ul>
  </PanoramaSection>,
  <PanoramaSection key="history" value="history" header="history">
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>
      {["Coast", "Park", "Hills", "Lake"].map((name) => (
        <a key={name} href={`#${name}`} style={{ ...block, aspectRatio: "1" }}>
          {name}
        </a>
      ))}
    </div>
  </PanoramaSection>,
  <PanoramaSection key="new" value="new" header="new">
    <Text as="p">Recently added albums and podcasts appear here.</Text>
  </PanoramaSection>,
  <PanoramaSection key="apps" value="apps" header="apps">
    <Text as="p">Apps that play music and video.</Text>
  </PanoramaSection>,
];

const meta = {
  title: "Navigation/Panorama",
  component: Panorama,
  args: { title: "music+videos", background, children: null, onValueChange: fn() },
  parameters: { platform: "phone", layout: "fullscreen" },
  render: (args) => (
    <Panorama {...args} style={{ blockSize: "44rem" }}>
      {sections}
    </Panorama>
  ),
} satisfies Meta<typeof Panorama>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The inline translation of a layer in px (its computed `translate` is `none` or `<x>px <y>px`). */
function translateX(element: Element | null): number {
  const value = element ? getComputedStyle(element).translate : "none";
  return value === "none" ? 0 : Number(value.split(" ")[0]?.replace("px", ""));
}

function holdNativeScroll(event: Event): void {
  event.stopImmediatePropagation();
}

export const CompactHeadings: Story = {
  args: { title: "Ägypten 音樂" },
  globals: { locale: "zh-Hant" },
  render: (args) => (
    <Panorama {...args} style={{ inlineSize: "min(100%, 320px)", blockSize: "220px" }}>
      <PanoramaSection value="photos" header="近期收藏的相片和影片">
        <Text as="p">按日期瀏覽相片。</Text>
      </PanoramaSection>
    </Panorama>
  ),
  play: async ({ canvas, userEvent }) => {
    await document.fonts.ready;
    const title = canvas.getByRole("heading", { level: 1 });
    const section = canvas.getByRole("group", { name: "近期收藏的相片和影片" });
    const header = canvas.getByRole("heading", { level: 2 });
    expect(title.getBoundingClientRect().bottom).toBeLessThanOrEqual(section.getBoundingClientRect().top + 1);
    const lineHeight = Number(getComputedStyle(header).lineHeight.replace("px", ""));
    expect(header.getBoundingClientRect().height).toBeGreaterThan(1.5 * lineHeight);
    canvas.getByRole("region", { name: "Ägypten 音樂" }).focus();
    await userEvent.tab();
    await expect(section).toHaveFocus();
    section.scrollTop = section.scrollHeight;
    expect(section.scrollTop).toBeGreaterThan(0);
    const content = canvas.getByText("按日期瀏覽相片。");
    expect(content.getBoundingClientRect().bottom).toBeLessThanOrEqual(section.getBoundingClientRect().bottom);
  },
};

/** Short Panoramas keep the next section peeking in and draw the same live section through either seam. */
export const ShortLoop: Story = {
  args: { onValueChange: fn() },
  render: (args) => (
    <div style={{ inlineSize: "min(100%, 400px)" }}>
      <Panorama {...args} style={{ blockSize: "35rem" }}>
        {sections.slice(0, 2)}
      </Panorama>
    </div>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    const collection = canvas.getByRole("group", { name: "collection" });
    const history = canvas.getByRole("group", { name: "history" });
    const bounds = region.getBoundingClientRect();
    const y = bounds.bottom - 32;
    const point = (portion: number) => ({ clientX: bounds.left + portion * bounds.width, clientY: y });
    const visible = (section: HTMLElement) => {
      const box = section.getBoundingClientRect();
      return Math.min(box.right, bounds.right) - Math.max(box.left, bounds.left);
    };

    await waitFor(() => expect(visible(history)).toBeGreaterThan(1));
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: region, coords: point(0.15) },
      { target: region, coords: point(0.85) },
    ]);
    await waitFor(() => expect(visible(history)).toBeGreaterThan(bounds.width / 2));
    await userEvent.pointer({ keys: "[/MouseLeft]", target: region, coords: point(0.85) });
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("history"));

    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: region, coords: point(0.85) },
      { target: region, coords: point(0.15) },
    ]);
    await waitFor(() => expect(visible(collection)).toBeGreaterThan(bounds.width / 2));
    await userEvent.pointer({ keys: "[/MouseLeft]", target: region, coords: point(0.15) });
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("collection"));
  },
};

/** Sections peek in from the end; the arrow keys move one section and wrap from the last to the first. */
export const Default: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    await expect(canvas.getByRole("heading", { level: 1, name: "music+videos" })).toBeVisible();
    await expect(canvas.getByRole("group", { name: "collection" })).toBeVisible();
    const history = canvas.getByRole("group", { name: "history" }).getBoundingClientRect();
    const view = region.getBoundingClientRect();
    // The next section peeks in: 48 of 480 logical px.
    expect(history.left).toBeLessThan(view.right);
    expect(Math.round(((view.right - history.left) / view.width) * 480)).toBe(48);
    expect(args.onValueChange).not.toHaveBeenCalled();
    expect(region).not.toHaveAttribute("data-metro-settling");

    const title = canvasElement.querySelector(".metro-panorama-title");
    const before = translateX(title);
    region.focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("history"));
    await expect(await canvas.findByText(/2 of 4/u)).toBeInTheDocument();
    // The title moves, but less than the sections.
    const moved = Math.abs(translateX(title) - before);
    expect(moved).toBeLessThan(history.left - view.left);

    // Each step waits for the previous one; the last step wraps to the first section.
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("new"));
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("apps"));
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("collection"));
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("apps"));
  },
};

/** A mouse drag follows the pointer and a quick release flicks to the next section. */
export const MouseDrag: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    const box = region.getBoundingClientRect();
    const y = box.top + box.height / 2;
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: region, coords: { clientX: box.left + 300, clientY: y } },
      { target: region, coords: { clientX: box.left + 280, clientY: y } },
      { target: region, coords: { clientX: box.left + 200, clientY: y } },
      { keys: "[/MouseLeft]", target: region, coords: { clientX: box.left + 120, clientY: y } },
    ]);
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("history"));
  },
};

/** Multiple commands retarget the same scroll, and intermediate scroll events cannot announce a section. */
export const InterruptedScroll: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas, canvasElement }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    for (const key of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft"]) {
      fireEvent.keyDown(region, { key });
      region.dispatchEvent(new Event("scrollend"));
    }
    await waitFor(() => {
      expect(args.onValueChange).toHaveBeenCalledTimes(1);
      expect(args.onValueChange).toHaveBeenLastCalledWith("new");
    });
    await waitFor(() => expect(canvasElement.querySelector("[data-metro-settling]")).toBeNull());
    const section = canvas.getByRole("group", { name: "new" });
    expect(section.getBoundingClientRect().left).toBeCloseTo(region.getBoundingClientRect().left, 0);
  },
};

/** The new section receives focus when a keyboard pan moves the focused link out of view. */
export const KeyboardFocusFollowsSection: Story = {
  play: async ({ canvas, userEvent }) => {
    const artists = canvas.getByRole("link", { name: "artists" });
    const history = canvas.getByRole("group", { name: "history" });
    artists.focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(history).toHaveFocus());
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "Coast" })).toHaveFocus();
  },
};

/** The last section remains active where the browser clamps scrolling at the non-wrapping end. */
export const EndWithoutWrapping: Story = {
  args: { loop: false, onValueChange: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    region.focus();
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(region).not.toHaveAttribute("data-metro-settling"));
    fireEvent(region, new Event("scrollend"));
    await expect(await canvas.findByText("apps 4 of 4")).toBeInTheDocument();
    expect(args.onValueChange).toHaveBeenCalledTimes(1);
    expect(args.onValueChange).toHaveBeenLastCalledWith("apps");
  },
};

/** A takeover that ends between snap points must finish aligning before announcing that section. */
export const NativeScrollBetweenSnapPoints: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    const history = canvas.getByRole("group", { name: "history" });
    const distance = history.getBoundingClientRect().left - region.getBoundingClientRect().left;
    fireEvent.keyDown(region, { key: "End" });
    fireEvent.wheel(region, { deltaX: distance });
    // Emulate the fractional position a browser can retain after applying the wheel's default action.
    region.style.scrollSnapType = "none";
    try {
      region.scrollBy({ left: distance * 0.7, behavior: "instant" });
      fireEvent(region, new Event("scrollend"));
      await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("history"));
      expect(args.onValueChange).toHaveBeenCalledTimes(1);
      expect(region).not.toHaveAttribute("data-metro-settling");
      expect(history.getBoundingClientRect().left).toBeCloseTo(region.getBoundingClientRect().left, 0);
    } finally {
      region.style.removeProperty("scroll-snap-type");
    }
  },
};

/** A second mouse swipe takes over the first settling scroll from its rendered position. */
export const ConsecutiveSwipes: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    const start = region.scrollLeft;
    const box = region.getBoundingClientRect();
    const y = box.top + box.height / 2;
    const swipe = () =>
      userEvent.pointer([
        { keys: "[MouseLeft>]", target: region, coords: { clientX: box.left + 305, clientY: y } },
        { target: region, coords: { clientX: box.left + 85, clientY: y } },
        { keys: "[/MouseLeft]", target: region, coords: { clientX: box.left + 65, clientY: y } },
      ]);
    await swipe();
    await waitFor(() => expect(region.scrollLeft - start).toBeGreaterThan(box.width * 0.56));
    await swipe();
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("new"));
    expect(region).not.toHaveAttribute("data-metro-settling");
  },
};

/** A second flick can cross a snap on either side of the seam before the first flick settles. */
export const ConsecutiveSwipesAcrossSeam: Story = {
  args: { defaultValue: "apps", onValueChange: fn() },
  render: (args) => (
    <Panorama {...args} style={{ inlineSize: "min(100%, 399.5px)", blockSize: "35rem" }}>
      {sections}
    </Panorama>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    const start = region.scrollLeft;
    const box = region.getBoundingClientRect();
    const y = box.bottom - 32;
    const point = (ratio: number) => ({ clientX: box.left + box.width * ratio, clientY: y });
    const swipe = (forward: boolean) => {
      const from = forward ? 0.86 : 0.14;
      return userEvent.pointer([
        { keys: "[MouseLeft>]", target: region, coords: point(from) },
        { target: region, coords: point(0.5) },
        { keys: "[/MouseLeft]", target: region, coords: point(1 - from) },
      ]);
    };
    const expectSection = async (name: string) => {
      const section = canvas.getByRole("group", { name });
      await waitFor(() => {
        expect(args.onValueChange).toHaveBeenLastCalledWith(name);
        expect(region).not.toHaveAttribute("data-metro-settling");
        expect(Math.abs(section.getBoundingClientRect().left - box.left)).toBeLessThan(1);
      });
    };

    await swipe(true);
    await waitFor(() => expect(region.scrollLeft - start).toBeGreaterThan(box.width * 0.56));
    await swipe(true);
    await expectSection("history");
    expect(args.onValueChange).toHaveBeenCalledTimes(1);

    const history = region.scrollLeft;
    await swipe(false);
    await waitFor(() => expect(history - region.scrollLeft).toBeGreaterThan(box.width * 0.56));
    await swipe(false);
    await expectSection("apps");
    expect(args.onValueChange).toHaveBeenCalledTimes(2);
  },
};

/** A native gesture can reach the next snap on the copied turn while the previous scroll is still active. */
export const ScrollAcrossUnsettledSeam: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas, canvasElement }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    const title = canvasElement.querySelector(".metro-panorama-title");
    const view = region.getBoundingClientRect();
    const first = region.scrollLeft;
    const collection = canvas.getByRole("group", { name: "collection" });
    const history = canvas.getByRole("group", { name: "history" });
    const previous = canvas.getByRole("group", { name: "new" });
    const step = history.getBoundingClientRect().left - view.left;
    const turn = first;
    const checkPosition = async (section: HTMLElement, position: number) => {
      region.scrollTo({ left: position, behavior: "instant" });
      await waitFor(() => expect(Math.abs(section.getBoundingClientRect().left - view.left)).toBeLessThan(1));
      expect(Math.abs(region.scrollLeft - position)).toBeLessThan(1);
    };
    region.style.scrollSnapType = "none";
    region.addEventListener("scrollend", holdNativeScroll, { capture: true });
    try {
      await checkPosition(history, first + turn + step);
      await checkPosition(collection, first + 2 * turn);
      fireEvent.pointerDown(region, { pointerType: "touch", pointerId: 1, isPrimary: true });
      expect(Math.abs(region.scrollLeft - first)).toBeLessThan(1);
      expect(Math.abs(collection.getBoundingClientRect().left - view.left)).toBeLessThan(1);
      fireEvent.pointerUp(region, { pointerType: "touch", pointerId: 1, isPrimary: true });
      await checkPosition(previous, first - 2 * step);
      expect(args.onValueChange).not.toHaveBeenCalled();
    } finally {
      region.removeEventListener("scrollend", holdNativeScroll, { capture: true });
      region.style.removeProperty("scroll-snap-type");
    }
    const titleBefore = translateX(title);
    fireEvent(region, new Event("scrollend"));
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("new"));
    expect(Math.abs(previous.getBoundingClientRect().left - view.left)).toBeLessThan(1);
    expect(Math.abs(translateX(title) - titleBefore)).toBeLessThan(1);
    expect(args.onValueChange).toHaveBeenCalledTimes(1);
  },
};

/** A controlled value can return to the starting section before the previous target is reached. */
export const ReversedControlledScroll: Story = {
  args: { onValueChange: fn() },
  render: function Render(args) {
    const [value, setValue] = useState("collection");
    return (
      <>
        <div className="sb-metro-actions sb-metro-gutter">
          <Button onClick={() => setValue("history")}>Show history</Button>
          <Button onClick={() => setValue("collection")}>Show collection</Button>
        </div>
        <Panorama {...args} value={value} style={{ blockSize: "40rem" }}>
          {sections}
        </Panorama>
      </>
    );
  },
  play: async ({ args, canvas, canvasElement }) => {
    fireEvent.click(canvas.getByRole("button", { name: "Show history" }));
    await waitFor(() => expect(canvasElement.querySelector("[data-metro-settling]")).not.toBeNull());
    fireEvent.click(canvas.getByRole("button", { name: "Show collection" }));
    await waitFor(() => expect(canvasElement.querySelector("[data-metro-settling]")).toBeNull());
    const region = canvas.getByRole("region", { name: "music+videos" });
    const section = canvas.getByRole("group", { name: "collection" });
    expect(section.getBoundingClientRect().left).toBeCloseTo(region.getBoundingClientRect().left, 0);
    expect(args.onValueChange).not.toHaveBeenCalled();

    fireEvent.keyDown(region, { key: "ArrowRight" });
    await expect(await canvas.findByText("history 2 of 4")).toBeInTheDocument();
    expect(args.onValueChange).toHaveBeenCalledTimes(1);
    expect(args.onValueChange).toHaveBeenLastCalledWith("history");
  },
};

/** Tapping the canvas during a transition does not cancel the pending section change. */
export const TapDuringScroll: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    region.focus();
    fireEvent.keyDown(region, { key: "ArrowRight" });
    expect(region).toHaveAttribute("data-metro-settling");
    const pointer = { pointerType: "touch", pointerId: 1, isPrimary: true, clientX: 140, clientY: 110 };
    fireEvent.pointerDown(region, pointer);
    fireEvent.pointerMove(region, { ...pointer, clientX: 138 });
    fireEvent.pointerUp(region, pointer);
    fireEvent.pointerDown(region, pointer);
    fireEvent.pointerMove(region, { ...pointer, clientY: 150 });
    fireEvent.pointerCancel(region, pointer);
    expect(region).toHaveAttribute("data-metro-settling");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("history"));
    expect(args.onValueChange).toHaveBeenCalledTimes(1);
    expect(region).not.toHaveAttribute("data-metro-settling");
  },
};

/** A horizontal touch pan takes over an unfinished programmatic scroll. */
export const TouchPanInterruptsScroll: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    const history = canvas.getByRole("group", { name: "history" });
    const pointer = { pointerType: "touch", pointerId: 1, isPrimary: true, clientX: 170, clientY: 110 };
    const distance = history.getBoundingClientRect().left - region.getBoundingClientRect().left;
    fireEvent.keyDown(region, { key: "End" });
    expect(region).toHaveAttribute("data-metro-settling");
    fireEvent.pointerDown(region, pointer);
    expect(region).toHaveAttribute("data-metro-settling");
    fireEvent.pointerMove(region, { ...pointer, clientX: 130 });
    fireEvent.pointerCancel(region, pointer);
    expect(region).not.toHaveAttribute("data-metro-settling");
    region.scrollBy({ left: distance, behavior: "instant" });
    fireEvent(region, new Event("scrollend"));
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("history"));
    expect(args.onValueChange).toHaveBeenCalledTimes(1);
    expect(history.getBoundingClientRect().left).toBeCloseTo(region.getBoundingClientRect().left, 0);
  },
};

/** The vertical wheel moves one section per notch. */
export const Wheel: Story = {
  play: async ({ args, canvas }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    region.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true }));
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("history"));
  },
};

/** A keyboard command can reverse an unfinished wheel step without announcing the abandoned section. */
export const WheelInterruptedByKeyboard: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    const collection = canvas.getByRole("group", { name: "collection" });
    region.focus();
    fireEvent.wheel(region, { deltaY: 100 });
    expect(region).toHaveAttribute("data-metro-settling");

    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(region).not.toHaveAttribute("data-metro-settling"));
    expect(collection.getBoundingClientRect().left).toBeCloseTo(region.getBoundingClientRect().left, 0);
    expect(region).toHaveFocus();
    expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

/** A wide section pans freely inside; its header drifts at half speed. */
export const WideSection: Story = {
  args: { onValueChange: fn() },
  render: (args) => (
    <Panorama {...args} style={{ blockSize: "44rem" }}>
      <PanoramaSection value="featured" header="featured">
        <Text as="p">Swipe to the wide section.</Text>
      </PanoramaSection>
      <PanoramaSection value="photos" header="all photos" wide>
        <div style={{ display: "grid", gridAutoFlow: "column", gridTemplateRows: "repeat(3, 120px)", gap: 12 }}>
          {Array.from({ length: 18 }, (_, index) => (
            <a key={String(index)} href={`#photo-${index}`} style={{ ...block, inlineSize: 120 }}>
              {`Photo ${index + 1}`}
            </a>
          ))}
        </div>
      </PanoramaSection>
      <PanoramaSection value="albums" header="albums">
        <Text as="p">Albums by date.</Text>
      </PanoramaSection>
    </Panorama>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    region.focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("photos"));
    const wide = canvas.getByRole("group", { name: "all photos" });
    expect(wide.getBoundingClientRect().width).toBeGreaterThan(region.getBoundingClientRect().width);
    // The pending step must still reach the wide section's far edge after the canvas narrows.
    const panorama = region.parentElement;
    if (!panorama) throw new Error("Expected the panorama container");
    const previousWidth = region.clientWidth;
    fireEvent.keyDown(region, { key: "ArrowRight" });
    panorama.style.inlineSize = `${Math.floor(previousWidth * 0.8)}px`;
    try {
      await waitFor(() => {
        expect(region.clientWidth).toBeLessThan(previousWidth);
        expect(Math.round(wide.getBoundingClientRect().right)).toBe(Math.round(region.getBoundingClientRect().right));
      });
    } finally {
      panorama.style.removeProperty("inline-size");
    }
    await waitFor(() => {
      expect(region.clientWidth).toBe(previousWidth);
      expect(Math.round(wide.getBoundingClientRect().right)).toBe(Math.round(region.getBoundingClientRect().right));
    });
    expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("albums"));
  },
};

function Controlled() {
  const [value, setValue] = useState("new");
  return (
    <>
      <output className="metro-type--body">{`Showing ${value}`}</output>
      <Panorama
        title="music+videos"
        background={background}
        value={value}
        onValueChange={setValue}
        style={{ blockSize: "40rem" }}
      >
        {sections}
      </Panorama>
    </>
  );
}

/** Opens on the section the user left last time (controlled value). */
export const ReturnToSection: Story = {
  render: () => <Controlled />,
  play: async ({ canvas }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    await waitFor(() => {
      const section = canvas.getByRole("group", { name: "new" }).getBoundingClientRect();
      expect(Math.abs(section.left - region.getBoundingClientRect().left)).toBeLessThan(1);
    });
    await expect(canvas.getByRole("status")).toHaveTextContent("Showing new");
  },
};

/** Right to left: sections continue to the left and Left arrow moves forward. */
export const RightToLeft: Story = {
  render: (args) => (
    <MetroProvider dir="rtl" platform="phone">
      <Panorama {...args} title="موسيقى" style={{ blockSize: "44rem" }}>
        {sections}
      </Panorama>
    </MetroProvider>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "موسيقى" });
    const history = canvas.getByRole("group", { name: "history" }).getBoundingClientRect();
    expect(history.right).toBeGreaterThan(region.getBoundingClientRect().left);
    expect(history.left).toBeLessThan(region.getBoundingClientRect().left);
    region.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("history"));
  },
};

export const WritingDirectionChange: Story = {
  args: { defaultValue: "history", onValueChange: fn() },
  render: function Render(args) {
    const [rtl, setRtl] = useState(false);
    return (
      <>
        <Button onClick={() => setRtl(!rtl)}>Change direction</Button>
        <MetroProvider dir={rtl ? "rtl" : "ltr"} platform="phone">
          <Panorama {...args} style={{ blockSize: "35rem" }}>
            {sections}
          </Panorama>
        </MetroProvider>
      </>
    );
  },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    const history = canvas.getByRole("group", { name: "history" });
    const title = canvasElement.querySelector(".metro-panorama-title");
    expect(translateX(title)).toBeLessThan(0);
    await userEvent.click(canvas.getByRole("button", { name: "Change direction" }));
    await waitFor(() => {
      expect(translateX(title)).toBeGreaterThan(0);
      expect(history.getBoundingClientRect().right).toBeCloseTo(region.getBoundingClientRect().right, 0);
    });
    expect(args.onValueChange).not.toHaveBeenCalled();
    region.focus({ preventScroll: true });
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("new"));
  },
};

export const SingleSectionWheel: Story = {
  render: (args) => (
    <Panorama {...args} style={{ blockSize: "35rem" }}>
      {sections[0]}
    </Panorama>
  ),
  play: ({ canvas }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    expect(region.scrollWidth).toBe(region.clientWidth);
    const wheel = new WheelEvent("wheel", { deltaY: 60, bubbles: true, cancelable: true });
    fireEvent(region, wheel);
    expect(wheel.defaultPrevented).toBe(false);
    expect(region).not.toHaveAttribute("data-metro-settling");
  },
};

const clampedLayout: MetroStyle = {
  inlineSize: "min(100%, 400px)",
  blockSize: "35rem",
  "--metro-panorama-section": "100px",
};

export const SharedEndOffset: Story = {
  args: { loop: false, onValueChange: fn() },
  render: (args) => (
    <Panorama {...args} style={clampedLayout}>
      <PanoramaSection value="featured" header="featured" wide>
        <div style={{ inlineSize: 500 }}>Featured photos</div>
      </PanoramaSection>
      <PanoramaSection value="photos" header="photos">
        Photos
      </PanoramaSection>
      <PanoramaSection value="albums" header="albums">
        Albums
      </PanoramaSection>
    </Panorama>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    region.focus();
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("albums"));
    const end = region.scrollLeft;
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("photos"));
    expect(region.scrollLeft).toBe(end);
    fireEvent(region, new Event("scrollend"));
    expect(args.onValueChange).toHaveBeenLastCalledWith("photos");
  },
};
