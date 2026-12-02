import { Button } from "@nmnmcc/metro-controls";
import { MetroProvider } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, spyOn, waitFor } from "storybook/test";

import { FlipView } from "./flip-view.js";

interface Slide {
  readonly id: string;
  readonly caption: string;
  readonly hue: number;
}

const slides: readonly Slide[] = [
  { id: "coast", caption: "Pacific coast", hue: 200 },
  { id: "forest", caption: "Redwood forest", hue: 140 },
  { id: "desert", caption: "Painted desert", hue: 30 },
  { id: "snow", caption: "First snow", hue: 220 },
  { id: "city", caption: "City lights", hue: 280 },
];

function renderSlide(slide: Slide) {
  return (
    <figure
      style={{
        display: "grid",
        alignContent: "end",
        inlineSize: "100%",
        blockSize: "100%",
        margin: 0,
        background: `linear-gradient(160deg, hsl(${slide.hue} 60% 35%), hsl(${slide.hue + 40} 70% 18%))`,
      }}
    >
      <figcaption style={{ padding: 20, color: "#fff", background: "rgb(0 0 0 / 0.6)" }}>{slide.caption}</figcaption>
    </figure>
  );
}

async function waitForSlideFade(region: HTMLElement): Promise<void> {
  await Promise.allSettled(region.getAnimations({ subtree: true }).map((animation) => animation.finished));
  await waitFor(() => expect(region.getAnimations({ subtree: true })).toHaveLength(0));
}

const meta = {
  title: "Navigation/FlipView",
  component: FlipView<Slide>,
  args: {
    items: slides,
    renderItem: renderSlide,
    getKey: (slide: Slide) => slide.id,
    label: "Trip photos",
    onValueChange: fn(),
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof FlipView<Slide>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TallCaption: Story = {
  args: {
    items: slides.slice(0, 1),
    style: { inlineSize: "min(100%, 280px)", blockSize: 120 },
    renderItem: () => (
      <p style={{ margin: 0, fontSize: "1.8em", lineHeight: 1.5 }}>
        近期收藏的相片和影片，也可以按日期在旅遊相簿中瀏覽。
      </p>
    ),
  },
  globals: { locale: "zh-Hant" },
  play: async ({ canvas, userEvent }) => {
    await document.fonts.ready;
    const caption = canvas.getByText("近期收藏的相片和影片，也可以按日期在旅遊相簿中瀏覽。");
    const content = caption.parentElement;
    if (!content) throw new Error("Missing FlipView content");
    const bounds = content.getBoundingClientRect();
    expect(caption.getBoundingClientRect().top).toBeGreaterThanOrEqual(bounds.top);
    canvas.getByRole("region", { name: "Trip photos" }).focus();
    await userEvent.tab();
    await expect(content).toHaveFocus();
    content.scrollTop = content.scrollHeight;
    expect(content.scrollTop).toBeGreaterThan(0);
    expect(caption.getBoundingClientRect().bottom).toBeLessThanOrEqual(bounds.bottom + 1);
  },
};

/** Keyboard: Right/Left step, Page Up/Down step, Home/End jump; no wrap. Far items are not rendered. */
export const Default: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    await expect(canvas.getByText("Pacific coast")).toBeVisible();
    expect(canvasElement.querySelector('[data-metro-slot="3"]')?.childElementCount).toBe(0);
    region.focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(1));
    await waitFor(() => expect(canvas.getByRole("group", { name: "2 of 5" })).not.toHaveAttribute("inert"));
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(4));
    await userEvent.keyboard("{ArrowRight}");
    await expect(args.onValueChange).toHaveBeenCalledTimes(2);
    await userEvent.keyboard("{PageUp}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(3));
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(0));
    await waitFor(() => expect(canvas.getByText("Pacific coast")).toBeVisible());
  },
};

/** Moving the mouse shows the Previous and Next buttons; there is no previous button on the first item. */
export const MouseButtons: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const previous = canvasElement.querySelector<HTMLButtonElement>(".metro-flip-view-button--previous");
    const next = canvasElement.querySelector<HTMLButtonElement>(".metro-flip-view-button--next");
    const region = canvas.getByRole("region", { name: "Trip photos" });
    await expect(next).toHaveAttribute("data-state", "hidden");
    const root = canvasElement.querySelector(".metro-flip-view");
    if (root) fireEvent.pointerMove(root, { pointerType: "mouse" });
    await waitFor(() => expect(next).toHaveAttribute("data-state", "visible"));
    await expect(previous).toHaveAttribute("data-state", "hidden");
    if (!next) throw new Error("Expected a next button");
    await userEvent.click(next);
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(1));
    await waitFor(() => expect(previous).toHaveAttribute("data-state", "visible"));
    await expect(region).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(0));
  },
};

/** A quick mouse drag flicks to the next item. */
export const Drag: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    const box = region.getBoundingClientRect();
    const y = box.top + box.height / 2;
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: region, coords: { clientX: box.left + 300, clientY: y } },
      { target: region, coords: { clientX: box.left + 270, clientY: y } },
      { target: region, coords: { clientX: box.left + 200, clientY: y } },
      { keys: "[/MouseLeft]", target: region, coords: { clientX: box.left + 150, clientY: y } },
    ]);
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(1));
  },
};

/** Losing the pointer mid-drag settles onto the item where the drag started. */
export const CanceledDrag: Story = {
  play: async ({ args, canvas }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    const bounds = region.getBoundingClientRect();
    const start = bounds.left + bounds.width * 0.85;
    const end = bounds.left + bounds.width * 0.15;
    const pointer = { pointerId: 1, pointerType: "mouse", isPrimary: true, clientY: bounds.top + bounds.height / 2 };
    fireEvent.pointerDown(region, { ...pointer, button: 0, clientX: start });
    fireEvent.pointerMove(region, { ...pointer, buttons: 1, clientX: end });
    await expect(region.scrollLeft).toBeGreaterThan(region.clientWidth / 2);
    fireEvent.pointerCancel(region, { ...pointer, clientX: end });
    await waitFor(() => expect(region.scrollLeft).toBe(0));
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

export const ReleaseOutside: Story = {
  play: async ({ args, canvas, canvasElement }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    const bounds = region.getBoundingClientRect();
    const start = bounds.left + bounds.width * 0.85;
    const end = bounds.left + bounds.width * 0.15;
    const pointer = { pointerId: 1, pointerType: "mouse", isPrimary: true, clientY: bounds.top + bounds.height / 2 };
    fireEvent.pointerDown(region, { ...pointer, button: 0, buttons: 1, clientX: start });
    fireEvent.pointerUp(canvasElement, { ...pointer, button: 0, buttons: 0, clientX: start });
    fireEvent.pointerMove(region, { ...pointer, buttons: 0, clientX: end });
    await expect(region.scrollLeft).toBe(0);
    await expect(region).not.toHaveAttribute("data-metro-panning");

    fireEvent.pointerDown(region, { ...pointer, button: 0, buttons: 1, clientX: start });
    fireEvent.pointerMove(region, { ...pointer, buttons: 1, clientX: end });
    fireEvent.pointerUp(region, { ...pointer, button: 0, buttons: 0, clientX: end });
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(1));
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
  },
};

/** Vertical orientation with a context indicator. */
export const Vertical: Story = {
  args: { orientation: "vertical", indicator: true },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    canvas.getByRole("region", { name: "Trip photos" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(1));
    const marks = canvasElement.querySelectorAll<HTMLButtonElement>(".metro-flip-view-mark");
    await waitFor(() => expect(marks[1]).toHaveAttribute("data-state", "current"));
    marks[3]?.click();
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(3));
  },
};

/** Phone: buttons and keys slide like a swipe; no hover buttons. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await expect(canvasElement.querySelector(".metro-flip-view-button")).toBeNull();
    canvas.getByRole("region", { name: "Trip photos" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(1));
  },
};

/** Right to left: the next item is to the left and Left arrow moves forward. */
export const RightToLeft: Story = {
  render: (args) => (
    <MetroProvider dir="rtl">
      <FlipView {...args} />
    </MetroProvider>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    region.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(1));
    await waitForSlideFade(region);
    await expect(region.scrollLeft).toBe(-region.clientWidth);
    if (!region.parentElement) throw new Error("Expected a FlipView root");
    region.parentElement.style.inlineSize = "240px";
    await waitFor(() => expect(region.scrollLeft).toBe(-240));
    await expect(canvas.getByRole("group", { name: "2 of 5" })).toBeVisible();
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
  },
};

/** The last keystroke wins even when all the fades overlap. */
export const RapidNavigation: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    await expect(region.getAnimations({ subtree: true })).toHaveLength(0);
    region.focus();
    const press = async (key: string): Promise<void> => {
      await userEvent.keyboard(key);
      await new Promise(requestAnimationFrame);
    };
    await press("{ArrowRight}");
    await press("{ArrowRight}");
    await press("{Home}");
    await press("{End}");
    await waitForSlideFade(region);
    await waitFor(() => expect(region.scrollLeft).toBe(4 * region.clientWidth));
    await expect(canvas.getByRole("group", { name: "5 of 5" })).toBeVisible();
    await expect(args.onValueChange).toHaveBeenLastCalledWith(4);
    await expect(region).toHaveFocus();
  },
};

/** A phone slide remains populated while another page request changes its destination. */
export const InterruptedSlide: Story = {
  args: { overscan: 0 },
  parameters: { platform: "phone" },
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    region.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByText("Redwood forest")).toBeInTheDocument();
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}{ArrowRight}");
    await expect(canvas.getByText("Painted desert")).toBeInTheDocument();
    await waitFor(() => expect(region.scrollLeft).toBe(2 * region.clientWidth));
    await expect(canvas.getByRole("group", { name: "3 of 5" })).toBeVisible();
    await expect(args.onValueChange).toHaveBeenLastCalledWith(2);
  },
};

/** When the app keeps a controlled value, the rejected page request never displaces it. */
export const ControlledSlide: Story = {
  args: { value: 0 },
  parameters: { platform: "phone" },
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    region.focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenCalledWith(1));
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(region.scrollLeft).toBe(0);
    await expect(canvas.getByRole("group", { name: "1 of 5" })).toBeVisible();
  },
};

/** A controlled change plays the fade and moves focus out of the departing slide. */
export const InteractiveSlides: Story = {
  args: { overscan: 0, renderItem: (slide) => <Button>{slide.caption}</Button> },
  render: function ControlledPhotos(args) {
    const [index, setIndex] = useState(0);
    return (
      <div className="sb-metro-stack">
        <div className="sb-metro-actions">
          <Button onClick={() => setIndex(1)}>Show second photo</Button>
        </div>
        <FlipView {...args} value={index} onValueChange={setIndex} />
      </div>
    );
  },
  play: async ({ canvas }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    canvas.getByRole("button", { name: "Pacific coast" }).focus();
    fireEvent.click(canvas.getByRole("button", { name: "Show second photo" }));
    await waitFor(() => expect(canvas.getByRole("group", { name: "2 of 5" })).not.toHaveAttribute("inert"));
    await expect(region).toHaveFocus();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const leaving = region.querySelector<HTMLElement>("[data-metro-leaving]");
      const content = leaving?.querySelector<HTMLElement>(".metro-flip-view-content");
      const fade = content
        ?.getAnimations()
        .find(
          ({ effect }) => effect instanceof KeyframeEffect && effect.getKeyframes().some((frame) => "opacity" in frame),
        );
      if (!leaving || !content || !fade) throw new Error("Expected an outgoing fade");
      await expect(leaving).toHaveAttribute("inert");
      const visibleOnRelease: boolean[] = [];
      const cancel = fade.cancel.bind(fade);
      const release = spyOn(fade, "cancel").mockImplementation(() => {
        cancel();
        visibleOnRelease.push(
          Object.hasOwn(leaving.dataset, "metroLeaving") &&
            content.isConnected &&
            getComputedStyle(content).opacity !== "0",
        );
      });
      try {
        for (const animation of region.getAnimations({ subtree: true })) animation.finish();
        await waitForSlideFade(region);
        await expect(region.querySelector("[data-metro-leaving]")).toBeNull();
        expect(visibleOnRelease).toEqual([false]);
      } finally {
        release.mockRestore();
      }
    }
  },
};

export const SlideJump: Story = {
  args: { transition: "slide", overscan: 0 },
  play: async ({ args, canvas }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    region.focus();
    fireEvent.keyDown(region, { key: "End" });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await waitFor(() => expect(region).toHaveAttribute("data-metro-settling"));
    }
    await waitFor(() => expect(region.scrollLeft).toBe(4 * region.clientWidth));
    await expect(args.onValueChange).toHaveBeenLastCalledWith(4);
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
  },
};

export const ReplacedFocusedSlide: Story = {
  args: { renderItem: (slide) => <Button>{slide.caption}</Button> },
  render: function ReplacingSlides(args) {
    const [replaced, setReplaced] = useState(false);
    const first = { id: "lake", caption: "Lake district", hue: 200 };
    return (
      <div className="sb-metro-stack">
        <Button onClick={() => setReplaced(true)}>Replace first photo</Button>
        <FlipView {...args} items={replaced ? [first, ...args.items.slice(1)] : args.items} />
      </div>
    );
  },
  play: async ({ canvas }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    canvas.getByRole("button", { name: "Pacific coast" }).focus();
    fireEvent.click(canvas.getByRole("button", { name: "Replace first photo" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: "Lake district" })).toBeVisible());
    await expect(region).toHaveFocus();
  },
};

export const CommandDuringDrag: Story = {
  render: function DraggingSlides(args) {
    const [index, setIndex] = useState(0);
    return (
      <div className="sb-metro-stack">
        <Button onClick={() => setIndex(2)}>Show third photo</Button>
        <FlipView
          {...args}
          value={index}
          onValueChange={(next) => {
            setIndex(next);
            args.onValueChange?.(next);
          }}
        />
      </div>
    );
  },
  play: async ({ args, canvas }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    const bounds = region.getBoundingClientRect();
    const start = bounds.left + bounds.width * 0.85;
    const end = bounds.left + bounds.width * 0.15;
    const pointer = { pointerId: 1, pointerType: "mouse", isPrimary: true, clientY: bounds.top + bounds.height / 2 };
    fireEvent.pointerDown(region, { ...pointer, button: 0, buttons: 1, clientX: start });
    fireEvent.pointerMove(region, { ...pointer, buttons: 1, clientX: end });
    await expect(region.scrollLeft).toBeGreaterThan(region.clientWidth / 2);

    fireEvent.click(canvas.getByRole("button", { name: "Show third photo" }));
    await waitFor(() => expect(region.scrollLeft).toBe(2 * region.clientWidth));

    fireEvent.pointerMove(region, { ...pointer, buttons: 1, clientX: end - 10 });
    fireEvent.pointerUp(region, { ...pointer, button: 0, buttons: 0, clientX: end - 10 });
    await expect(region.scrollLeft).toBe(2 * region.clientWidth);
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

export const DirectionDuringSlide: Story = {
  args: { transition: "slide" },
  render: function ChangingDirection(args) {
    const [rtl, setRtl] = useState(false);
    return (
      <MetroProvider dir={rtl ? "rtl" : "ltr"} className="sb-metro-stack">
        <Button onClick={() => setRtl(true)}>Use right-to-left reading order</Button>
        <FlipView {...args} />
      </MetroProvider>
    );
  },
  play: async ({ args, canvas }) => {
    const region = canvas.getByRole("region", { name: "Trip photos" });
    region.focus();
    fireEvent.keyDown(region, { key: "ArrowRight" });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await waitFor(() => expect(region).toHaveAttribute("data-metro-settling"));
    }
    fireEvent.click(canvas.getByRole("button", { name: "Use right-to-left reading order" }));
    await waitFor(() => expect(region.scrollLeft).toBe(-region.clientWidth));
    await expect(canvas.getByRole("group", { name: "2 of 5" })).toBeVisible();
    await expect(args.onValueChange).toHaveBeenLastCalledWith(1);
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
  },
};
