import { MetroProvider } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn, waitFor } from "storybook/test";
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

/** Moving the mouse shows the previous/next buttons; there is no previous button on the first item. */
export const MouseButtons: Story = {
  play: async ({ args, canvasElement }) => {
    const previous = canvasElement.querySelector<HTMLButtonElement>(".metro-flip-view-button--previous");
    const next = canvasElement.querySelector<HTMLButtonElement>(".metro-flip-view-button--next");
    await expect(next).toHaveAttribute("data-state", "hidden");
    const root = canvasElement.querySelector(".metro-flip-view");
    if (root) fireEvent.pointerMove(root, { pointerType: "mouse" });
    await waitFor(() => expect(next).toHaveAttribute("data-state", "visible"));
    await expect(previous).toHaveAttribute("data-state", "hidden");
    next?.click();
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(1));
    await waitFor(() => expect(previous).toHaveAttribute("data-state", "visible"));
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

/** Vertical orientation with a context indicator. */
export const Vertical: Story = {
  args: { orientation: "vertical", indicator: true },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    canvas.getByRole("region", { name: "Trip photos" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(1));
    const marks = canvasElement.querySelectorAll(".metro-flip-view-mark");
    await waitFor(() => expect(marks[1]).toHaveAttribute("data-state", "current"));
    (marks[3] as HTMLButtonElement | undefined)?.click();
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
    canvas.getByRole("region", { name: "Trip photos" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(1));
    await waitFor(() => expect(canvas.getByText("Redwood forest")).toBeVisible());
  },
};
