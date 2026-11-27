import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { countBadge, glyphBadge } from "../badge/badge-content.js";
import type { TileContent } from "../content/tile-content.js";
import { createManualScheduler } from "../scheduler/scheduler.js";
import type { ManualTileScheduler } from "../scheduler/scheduler.js";
import { LiveTile } from "./live-tile.js";
import { createTileQueue, useTileQueue } from "./tile-queue.js";

/** Draws a landscape photo stand-in on a canvas (no network). */
function photo(hue: number, width = 310, height = 310): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return "";
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, `hsl(${hue} 70% 72%)`);
  sky.addColorStop(1, `hsl(${hue + 30} 55% 38%)`);
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  context.fillStyle = `hsl(${hue + 90} 40% 28%)`;
  context.beginPath();
  context.moveTo(0, height * 0.75);
  context.quadraticCurveTo(width * 0.3, height * 0.45, width * 0.6, height * 0.7);
  context.quadraticCurveTo(width * 0.8, height * 0.85, width, height * 0.6);
  context.lineTo(width, height);
  context.lineTo(0, height);
  context.fill();
  return canvas.toDataURL("image/png");
}

/** Draws a flat white glyph on a transparent canvas: a cloud logo. */
function logo(size = 150): string {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return "";
  context.fillStyle = "#fff";
  const s = size / 150;
  context.beginPath();
  context.arc(62 * s, 78 * s, 20 * s, 0, Math.PI * 2);
  context.arc(84 * s, 70 * s, 24 * s, 0, Math.PI * 2);
  context.arc(102 * s, 84 * s, 16 * s, 0, Math.PI * 2);
  context.rect(48 * s, 80 * s, 62 * s, 20 * s);
  context.fill();
  return canvas.toDataURL("image/png");
}

const clocks = new Map<string, ManualTileScheduler>();
const clock = (name: string): ManualTileScheduler => {
  const existing = clocks.get(name);
  if (existing) return existing;
  const created = createManualScheduler({ seed: 3 });
  clocks.set(name, created);
  return created;
};
const resetClock = (name: string) => () => {
  clocks.set(name, createManualScheduler({ seed: 3 }));
};

const weather: TileContent = {
  medium: { layout: "heading-lines", heading: "18°", lines: ["Seattle", "Light rain", "12° / 19°"] },
  wide: { layout: "thumbnail", image: { src: photo(200, 80, 80), alt: "Rain cloud" }, text: { kind: "heading-lines", heading: "Seattle 18°", lines: ["Light rain", "Today 12° / 19°", "Tomorrow 14° / 21°"] } },
  large: { layout: "heading-lines", heading: "Seattle 18°", lines: ["Light rain", "Today 12° / 19°", "Tomorrow 14° / 21°", "Friday 15° / 22°"] },
};

const meta = {
  title: "Tiles/LiveTile",
  component: LiveTile,
  args: { name: "Weather", size: "medium", onClick: fn() },
  argTypes: { size: { control: "inline-radio", options: ["small", "medium", "wide", "large"] } },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A Start tile with live content: typed layouts per size, peek, a cycling update queue, badges, and the phone flip, cycle and iconic styles. One target whose accessible name summarizes what it shows.",
      },
    },
  },
} satisfies Meta<typeof LiveTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DefaultFace: Story = {
  render: (args) => <LiveTile {...args} logo={logo()} />,
  play: async ({ args, canvas, userEvent }) => {
    const tile = canvas.getByRole("button", { name: "Weather" });
    await expect(tile).toHaveAttribute("data-layout", "default");
    await userEvent.click(tile);
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const Sizes: Story = {
  render: (args) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "start" }}>
      {(["small", "medium", "wide", "large"] as const).map((size) => (
        <LiveTile key={size} {...args} name={`Weather ${size}`} size={size} logo={logo()} content={weather} badge={countBadge(3)} />
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const small = canvas.getByRole("button", { name: /^Weather small/ });
    await expect(small).toHaveAccessibleName("Weather small, 3");
    await expect(canvas.getByRole("button", { name: /^Weather medium/ })).toHaveAccessibleName("Weather medium, 18°, Seattle, Light rain, 12° / 19°, 3");
    await expect(small.getBoundingClientRect().width).toBeCloseTo(70, 0);
    await expect(canvas.getByRole("button", { name: /^Weather wide/ }).getBoundingClientRect().width).toBeCloseTo(310, 0);
    await expect(canvas.getByRole("button", { name: /^Weather large/ }).getBoundingClientRect().height).toBeCloseTo(310, 0);
  },
};

export const Link: Story = {
  args: { name: "Photos", href: "#photos", size: "wide" },
  render: (args) => (
    <LiveTile
      {...args}
      content={{ wide: { layout: "image-collection", images: [200, 120, 40, 300, 260].map((hue) => ({ src: photo(hue), alt: "" })) } }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Photos" })).toHaveAttribute("href", "#photos");
  },
};

export const Badges: Story = {
  render: (args) => (
    <div style={{ display: "flex", gap: 10 }}>
      <LiveTile {...args} name="Mail" logo={logo()} badge={countBadge(12)} />
      <LiveTile {...args} name="Store" logo={logo()} badge={countBadge(250)} />
      <LiveTile {...args} name="Music" logo={logo()} badge={glyphBadge("playing")} />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Mail, 12" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Store, 99+" })).toHaveTextContent("99+");
    await expect(canvas.getByRole("button", { name: "Music, Playing" })).toBeVisible();
  },
};

export const CustomColor: Story = {
  args: { name: "Notes", background: "#f0a30a" },
  render: (args) => <LiveTile {...args} content={{ medium: { layout: "block", block: "7", label: "notes" } }} />,
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("button", { name: "Notes, 7 notes" });
    await expect(getComputedStyle(tile).color).toBe("rgb(0, 0, 0)");
  },
};

export const Peek: Story = {
  args: { name: "Travel", size: "wide" },
  beforeEach: resetClock("peek"),
  render: (args) => (
    <LiveTile
      {...args}
      scheduler={clock("peek")}
      content={{
        wide: {
          layout: "peek-image",
          image: { src: photo(30, 310, 150), alt: "Desert" },
          back: { kind: "heading-body", heading: "Joshua Tree", body: "Three nights under the stars, from 249" },
        },
      }}
    />
  ),
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("button", { name: "Travel, Joshua Tree, Three nights under the stars, from 249" });
    await expect(tile).toHaveAttribute("data-side", "front");
    await waitFor(() => expect(clock("peek").pending()).toBeGreaterThan(0));
    clock("peek").advance(8000);
    await waitFor(() => expect(tile).toHaveAttribute("data-side", "back"));
    clock("peek").advance(8000);
    await waitFor(() => expect(tile).toHaveAttribute("data-side", "front"));
  },
};

export const PausesWhileFocused: Story = {
  args: { name: "Travel", size: "medium" },
  beforeEach: resetClock("focus"),
  render: (args) => (
    <LiveTile
      {...args}
      scheduler={clock("focus")}
      content={{ medium: { layout: "peek-image", image: { src: photo(30, 150, 150) }, back: { kind: "body", body: "Joshua Tree" } } }}
    />
  ),
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("button", { name: "Travel, Joshua Tree" });
    tile.focus();
    clock("focus").advance(10_000);
    await expect(tile).toHaveAttribute("data-side", "front");
    tile.blur();
    await waitFor(() => expect(clock("focus").pending()).toBeGreaterThan(0));
    clock("focus").advance(10_000);
    await waitFor(() => expect(tile).toHaveAttribute("data-side", "back"));
  },
};

function QueueDemo({ scheduler, ...props }: { scheduler: ManualTileScheduler; name: string }): ReactElement {
  const queue = useTileQueue({ scheduler });
  const headlines = ["Rain moves in tonight", "Ferry schedule changes", "New park opens", "Market hours extended", "Library reopens", "Bridge closed Sunday"];
  return (
    <div style={{ display: "grid", gap: 20, justifyItems: "start" }}>
      <LiveTile {...props} size="wide" queue={queue.state} scheduler={scheduler} logo={logo()} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Button onClick={() => queue.setCycling(!queue.state.cycle.wide)}>{queue.state.cycle.wide ? "Stop cycling" : "Cycle"}</Button>
        <Button
          onClick={() =>
            queue.push({
              content: { wide: { layout: "heading-body", heading: "News", body: headlines[queue.state.notifications.length % headlines.length] ?? "" } },
            })
          }
        >
          Add update
        </Button>
        <Button onClick={() => queue.push({ content: { wide: { layout: "body", body: "Weather alert" } }, tag: "alert" })}>Replace alert</Button>
        <Button onClick={() => queue.clear()}>Clear</Button>
      </div>
    </div>
  );
}

export const UpdateQueue: Story = {
  args: { name: "News" },
  beforeEach: resetClock("queue"),
  render: (args) => <QueueDemo name={args.name} scheduler={clock("queue")} />,
  play: async ({ canvas, userEvent }) => {
    const tile = canvas.getByRole("button", { name: /^News/ });
    await expect(tile).toHaveAccessibleName("News");
    await userEvent.click(canvas.getByRole("button", { name: "Cycle" }));
    for (let index = 0; index < 3; index++) await userEvent.click(canvas.getByRole("button", { name: "Add update" }));
    await waitFor(() => expect(tile).toHaveAccessibleName("News, News, New park opens"));
    await userEvent.click(canvas.getByRole("button", { name: "Replace alert" }));
    await userEvent.click(canvas.getByRole("button", { name: "Replace alert" }));
    await waitFor(() => expect(tile).toHaveAccessibleName("News, Weather alert"));
    // Cycling moves to the next queued update after the dwell.
    await userEvent.unhover(tile);
    await waitFor(() => expect(clock("queue").pending()).toBeGreaterThan(0));
    clock("queue").advance(8000);
    await waitFor(() => expect(tile).toHaveAccessibleName("News, News, New park opens"));
    await userEvent.click(canvas.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(tile).toHaveAccessibleName("News"));
  },
};

export const PrivateOnPublicSurface: Story = {
  args: { name: "Messages", publicSurface: true },
  render: (args) => {
    const queue = createTileQueue();
    queue.push({ content: { medium: { layout: "heading-body", heading: "Ann", body: "See you at 8" } }, private: true });
    return <LiveTile {...args} queue={queue.getSnapshot()} logo={logo()} />;
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Messages" })).toHaveAttribute("data-layout", "default");
  },
};

export const PhoneSizes: Story = {
  parameters: { platform: "phone" },
  render: (args) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: 24 }}>
      <LiveTile {...args} name="Small" size="small" content={{ small: { layout: "icon", icon: { src: logo(71) } } }} badge={countBadge(4)} />
      <LiveTile {...args} name="Medium" size="medium" content={weather} />
      <LiveTile {...args} name="Wide" size="wide" content={weather} badge={glyphBadge("alert")} />
    </div>
  ),
  play: async ({ canvas }) => {
    const medium = canvas.getByRole("button", { name: /^Medium/ });
    const wide = canvas.getByRole("button", { name: /^Wide/ });
    await expect(wide.getBoundingClientRect().width / medium.getBoundingClientRect().width).toBeCloseTo(432 / 210, 2);
    await expect(canvas.getByRole("button", { name: "Small, 4" })).toBeVisible();
    await expect(wide).toHaveAccessibleName(/Alert$/);
  },
};

export const PhoneFlip: Story = {
  args: { name: "Mail", size: "medium" },
  parameters: { platform: "phone" },
  beforeEach: resetClock("flip"),
  render: (args) => (
    <div style={{ padding: 24 }}>
      <LiveTile
        {...args}
        scheduler={clock("flip")}
        phoneTile={{ style: "flip", title: "Mail", count: 5, image: { src: photo(220) }, back: { title: "Ann Lee", body: "Lunch tomorrow?" } }}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("button", { name: "Mail, Mail, Lunch tomorrow?, Ann Lee, 5" });
    await waitFor(() => expect(clock("flip").pending()).toBeGreaterThan(0));
    clock("flip").advance(10_000);
    await waitFor(() => expect(tile).toHaveAttribute("data-side", "back"));
  },
};

export const PhoneCycle: Story = {
  args: { name: "Photos", size: "wide" },
  parameters: { platform: "phone" },
  beforeEach: resetClock("cycle"),
  render: (args) => (
    <div style={{ padding: 24 }}>
      <LiveTile {...args} scheduler={clock("cycle")} phoneTile={{ style: "cycle", title: "Photos", images: [20, 140, 260].map((hue) => ({ src: photo(hue, 432, 210) })) }} />
    </div>
  ),
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("button", { name: "Photos, Photos" });
    await expect(tile).toHaveAttribute("data-cycle", "0");
    await waitFor(() => expect(clock("cycle").pending()).toBeGreaterThan(0));
    clock("cycle").advance(6000);
    await waitFor(() => expect(tile).toHaveAttribute("data-cycle", "1"));
  },
};

export const PhoneIconic: Story = {
  args: { name: "Messaging" },
  parameters: { platform: "phone" },
  render: (args) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: 24 }}>
      <LiveTile {...args} size="small" phoneTile={{ style: "iconic", count: 3, smallIcon: { src: logo(110) } }} />
      <LiveTile {...args} size="medium" phoneTile={{ style: "iconic", title: "Messaging", count: 3, icon: { src: logo(202) } }} />
      <LiveTile
        {...args}
        size="wide"
        phoneTile={{ style: "iconic", title: "Messaging", count: 3, smallIcon: { src: logo(110) }, lines: ["Ann Lee", "Lunch tomorrow?", "Let me know by 10"], background: "#1ba1e2" }}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Messaging, 3" })).toHaveAttribute("data-size", "small");
    await expect(canvas.getByRole("button", { name: "Messaging, Messaging, Ann Lee, Lunch tomorrow?, Let me know by 10, 3" })).toBeVisible();
  },
};
