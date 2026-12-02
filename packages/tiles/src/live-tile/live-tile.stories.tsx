import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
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

/** Draws a flat white icon on a transparent canvas: a cloud logo. */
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
  wide: {
    layout: "thumbnail",
    image: { src: photo(200, 80, 80), alt: "Rain cloud" },
    text: {
      kind: "heading-lines",
      heading: "Seattle 18°",
      lines: ["Light rain", "Today 12° / 19°", "Tomorrow 14° / 21°"],
    },
  },
  large: {
    layout: "heading-lines",
    heading: "Seattle 18°",
    lines: ["Light rain", "Today 12° / 19°", "Tomorrow 14° / 21°", "Friday 15° / 22°"],
  },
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
          "A Start tile can show live content in typed layouts for each size. It supports peeks, a queue of updates that cycle, badges, and the phone flip, cycle, and iconic styles. The whole tile is one target. Its accessible name sums up what it shows.",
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
    <div className="sb-metro-actions" style={{ alignItems: "start" }}>
      {(["small", "medium", "wide", "large"] as const).map((size) => (
        <LiveTile
          key={size}
          {...args}
          name={`Weather ${size}`}
          size={size}
          logo={logo()}
          content={weather}
          badge={countBadge(3)}
        />
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const small = canvas.getByRole("button", { name: /^Weather small/u });
    await expect(small).toHaveAccessibleName("Weather small, 3");
    await expect(canvas.getByRole("button", { name: /^Weather medium/u })).toHaveAccessibleName(
      "Weather medium, 18°, Seattle, Light rain, 12° / 19°, 3",
    );
    await expect(small.getBoundingClientRect().width).toBeCloseTo(70, 0);
    await expect(canvas.getByRole("button", { name: /^Weather wide/u }).getBoundingClientRect().width).toBeCloseTo(
      310,
      0,
    );
    await expect(canvas.getByRole("button", { name: /^Weather large/u }).getBoundingClientRect().height).toBeCloseTo(
      310,
      0,
    );
  },
};

export const Link: Story = {
  args: { name: "Photos", href: "#photos", size: "wide" },
  render: (args) => (
    <LiveTile
      {...args}
      content={{
        wide: {
          layout: "image-collection",
          images: [200, 120, 40, 300, 260].map((hue) => ({ src: photo(hue), alt: "" })),
        },
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Photos" })).toHaveAttribute("href", "#photos");
  },
};

export const Badges: Story = {
  render: (args) => (
    <div className="sb-metro-actions">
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
    const tile = canvas.getByRole("button", { name: "Travel, Desert" });
    await expect(tile).toHaveAttribute("data-side", "front");
    await expect(tile.getAnimations({ subtree: true })).toHaveLength(0);
    await waitFor(() => expect(clock("peek").pending()).toBeGreaterThan(0));
    clock("peek").advance(8000);
    await waitFor(() => expect(tile).toHaveAttribute("data-side", "back"));
    await expect(tile).toHaveAccessibleName("Travel, Joshua Tree, Three nights under the stars, from 249");
    await waitFor(() => expect(clock("peek").pending()).toBe(1));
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
      content={{
        medium: {
          layout: "peek-image",
          image: { src: photo(30, 150, 150) },
          back: { kind: "body", body: "Joshua Tree" },
        },
      }}
    />
  ),
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("button", { name: "Travel" });
    await waitFor(() => expect(clock("focus").pending()).toBe(1));
    tile.focus();
    await waitFor(() => expect(clock("focus").pending()).toBe(0));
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
  const headlines = [
    "Rain moves in tonight",
    "Ferry schedule changes",
    "New park opens",
    "Market hours extended",
    "Library reopens",
    "Bridge closed Sunday",
  ];
  return (
    <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
      <LiveTile {...props} size="wide" queue={queue.state} scheduler={scheduler} logo={logo()} />
      <div className="sb-metro-actions">
        <Button onClick={() => queue.setCycling(!queue.state.cycle.wide)}>
          {queue.state.cycle.wide ? "Stop cycling" : "Cycle"}
        </Button>
        <Button
          onClick={() =>
            queue.push({
              content: {
                wide: {
                  layout: "heading-body",
                  heading: "News",
                  body: headlines[queue.state.notifications.length % headlines.length] ?? "",
                },
              },
            })
          }
        >
          Add update
        </Button>
        <Button
          onClick={() => queue.push({ content: { wide: { layout: "body", body: "Weather alert" } }, tag: "alert" })}
        >
          Replace alert
        </Button>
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
    const tile = canvas.getByRole("button", { name: /^News/u });
    await expect(tile).toHaveAccessibleName("News");
    await userEvent.click(canvas.getByRole("button", { name: "Cycle" }));
    const add = canvas.getByRole("button", { name: "Add update" });
    await userEvent.click(add);
    await userEvent.click(add);
    await userEvent.click(add);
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
    queue.push({
      content: { medium: { layout: "heading-body", heading: "Ann", body: "See you at 8" } },
      private: true,
    });
    return <LiveTile {...args} queue={queue.getSnapshot()} logo={logo()} />;
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Messages" })).toHaveAttribute("data-layout", "default");
  },
};

function UpdateSurface({ scheduler, paused }: { scheduler: ManualTileScheduler; paused?: boolean }): ReactElement {
  const queue = useTileQueue({ scheduler });
  const [publicSurface, setPublicSurface] = useState(false);
  return (
    <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
      <LiveTile
        name="Messages"
        publicSurface={publicSurface}
        queue={queue.state}
        scheduler={scheduler}
        paused={paused ?? false}
        announce
      />
      <div className="sb-metro-actions">
        <Button
          onClick={() =>
            queue.push({ content: { medium: { layout: "body", body: "Confidential message" } }, private: true })
          }
        >
          Private update
        </Button>
        <Button onClick={() => queue.push({ content: { medium: { layout: "body", body: "Public message" } } })}>
          Public update
        </Button>
        <Button onClick={() => setPublicSurface((shared) => !shared)}>
          {publicSurface ? "Hide from public" : "Show on public surface"}
        </Button>
      </div>
    </div>
  );
}

export const SwitchingToPublicSurface: Story = {
  beforeEach: resetClock("privacy"),
  render: () => <UpdateSurface scheduler={clock("privacy")} />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const tile = canvas.getByRole("button", { name: /^Messages/u });
    const announcement = canvasElement.querySelector("[aria-live]");
    await userEvent.click(canvas.getByRole("button", { name: "Private update" }));
    await expect(tile).toHaveAccessibleName("Messages, Confidential message");
    await expect(announcement).toHaveTextContent("Messages: Confidential message");
    await userEvent.click(canvas.getByRole("button", { name: "Show on public surface" }));
    await expect(tile).toHaveAccessibleName("Messages");
    await expect(tile).not.toHaveTextContent("Confidential message");
    await expect(announcement).not.toHaveTextContent("Confidential message");
    await userEvent.click(canvas.getByRole("button", { name: "Hide from public" }));
    await expect(tile).toHaveAccessibleName("Messages, Confidential message");
    await userEvent.click(canvas.getByRole("button", { name: "Public update" }));
    await expect(tile).toHaveAccessibleName("Messages, Public message");
    await userEvent.click(canvas.getByRole("button", { name: "Show on public surface" }));
    await expect(tile).not.toHaveTextContent("Confidential message");
  },
};

export const PhoneUpdateTransition: Story = {
  parameters: { platform: "phone" },
  beforeEach: resetClock("phone-update"),
  render: () => <UpdateSurface scheduler={clock("phone-update")} />,
  play: async ({ canvas, userEvent }) => {
    const tile = canvas.getByRole("button", { name: /^Messages/u });
    await expect(tile.getAnimations({ subtree: true })).toHaveLength(0);
    await userEvent.click(canvas.getByRole("button", { name: "Public update" }));
    await expect(tile).toHaveAccessibleName("Messages, Public message");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const incoming = tile.querySelector<HTMLElement>('[data-layer="incoming"]');
      const animation = incoming?.getAnimations().at(0);
      if (!incoming || !animation) throw new Error("The new phone face did not start its transition");
      animation.pause();
      animation.currentTime = 0;
      const style = getComputedStyle(incoming).transform;
      const transform = new DOMMatrix(style === "none" ? undefined : style);
      await expect(transform.m22).toBeCloseTo(0);
      await expect(transform.m23).toBeCloseTo(-1);
      animation.finish();
    }
  },
};

export const PausedUpdateTransition: Story = {
  beforeEach: resetClock("paused-update"),
  render: () => <UpdateSurface scheduler={clock("paused-update")} paused />,
  play: async ({ canvas, userEvent }) => {
    const tile = canvas.getByRole("button", { name: "Messages" });
    await userEvent.click(canvas.getByRole("button", { name: "Public update" }));
    await expect(tile).toHaveAccessibleName("Messages, Public message");
    await expect(tile.querySelector('[data-layer="outgoing"]')).toBeNull();
    await expect(tile.getAnimations({ subtree: true })).toHaveLength(0);
  },
};

export const SavedQueueExpiry: Story = {
  beforeEach: resetClock("saved-expiry"),
  render: () => {
    const scheduler = clock("saved-expiry");
    return (
      <LiveTile
        name="Alerts"
        scheduler={scheduler}
        paused
        queue={{
          notifications: [
            {
              key: "weather-alert",
              content: { medium: { layout: "body", body: "Storm warning" } },
              expires: scheduler.now() + 1000,
              deliveredAt: scheduler.now(),
              private: false,
            },
          ],
          scheduled: [],
          cycle: { medium: false, wide: false, large: false },
          enabled: true,
        }}
      />
    );
  },
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("button", { name: "Alerts, Storm warning" });
    await waitFor(() => expect(clock("saved-expiry").pending()).toBe(1));
    clock("saved-expiry").advance(1000);
    await waitFor(() => expect(tile).toHaveAccessibleName("Alerts"));
    await expect(tile).toHaveAttribute("data-layout", "default");
    await expect(tile).not.toHaveTextContent("Storm warning");
  },
};

export const SwitchingFaceAndTarget: Story = {
  render: function Render() {
    const [phone, setPhone] = useState(false);
    const [link, setLink] = useState(false);
    return (
      <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
        <LiveTile
          name="Messages"
          content={{ medium: { layout: "body", body: "Latest message" } }}
          {...(phone ? { phoneTile: { style: "iconic", title: "Inbox", count: 3 } } : {})}
          {...(link ? { href: "#inbox" } : {})}
        />
        <div className="sb-metro-actions">
          <Button onClick={() => setPhone((current) => !current)}>Switch face</Button>
          <Button onClick={() => setLink(true)}>Switch target</Button>
        </div>
      </div>
    );
  },
  play: async ({ canvas, userEvent }) => {
    const tile = canvas.getByRole("button", { name: "Messages, Latest message" });
    const switchFace = canvas.getByRole("button", { name: "Switch face" });
    const switchTarget = canvas.getByRole("button", { name: "Switch target" });
    const face = switchFace.getBoundingClientRect();
    const target = switchTarget.getBoundingClientRect();
    await expect(face.top - tile.getBoundingClientRect().bottom).toBeGreaterThanOrEqual(20);
    await expect(
      Math.max(target.left - face.right, face.left - target.right, target.top - face.bottom),
    ).toBeGreaterThanOrEqual(10);
    await userEvent.click(switchFace);
    await expect(tile).toHaveAccessibleName("Messages, Inbox, 3");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const outgoing = tile.querySelector('[data-layer="outgoing"]');
      await expect(outgoing).toHaveTextContent("Latest message");
      const playback = outgoing?.getAnimations().at(0);
      if (!playback) throw new Error("Expected the original face to animate out.");
      playback.pause();
      await userEvent.click(switchTarget);
      const link = canvas.getByRole("link", { name: "Messages, Inbox, 3" });
      await expect(link.querySelector('[data-layer="outgoing"]')).toBeNull();
      await expect(playback.playState).toBe("idle");
    }
  },
};

function SwitchingTarget({ scheduler }: { scheduler: ManualTileScheduler }): ReactElement {
  const [asLink, setAsLink] = useState(false);
  const [mounted, setMounted] = useState(true);
  return (
    <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
      {mounted && (
        <LiveTile
          name="Travel"
          {...(asLink ? { href: "#travel" } : {})}
          scheduler={scheduler}
          interval={1000}
          content={{
            medium: {
              layout: "peek-image",
              image: { src: photo(30, 150, 150) },
              back: { kind: "body", body: "Joshua Tree" },
            },
          }}
        />
      )}
      <div className="sb-metro-actions">
        <Button onClick={() => setAsLink((link) => !link)}>Switch tile type</Button>
        <Button onClick={() => setMounted((present) => !present)}>{mounted ? "Unmount tile" : "Mount tile"}</Button>
        <Button onClick={() => scheduler.advance(1000)}>Advance dwell</Button>
      </div>
    </div>
  );
}

export const SwitchingTargetType: Story = {
  beforeEach: resetClock("target-type"),
  render: () => <SwitchingTarget scheduler={clock("target-type")} />,
  play: async ({ canvas, userEvent }) => {
    const scheduler = clock("target-type");
    const tile = canvas.getByRole("button", { name: /^Travel/u });
    await expect(tile).toHaveAttribute("data-side", "front");
    await userEvent.click(canvas.getByRole("button", { name: "Switch tile type" }));
    const link = canvas.getByRole("link", { name: /^Travel/u });
    link.focus();
    await expect(link).toHaveFocus();
    await waitFor(() => expect(scheduler.pending()).toBe(0));
    scheduler.advance(1000);
    await expect(link).toHaveAttribute("data-side", "front");
    link.blur();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      scheduler.advance(1000);
      await expect(link).toHaveAttribute("data-side", "front");
    } else {
      await waitFor(() => expect(scheduler.pending()).toBe(1));
      scheduler.advance(1000);
      await waitFor(() => expect(link).toHaveAttribute("data-side", "back"));
      link.focus();
      await waitFor(() => expect(link.getAnimations({ subtree: true })).toHaveLength(0));
    }
    await userEvent.click(canvas.getByRole("button", { name: "Unmount tile" }));
    await waitFor(() => expect(scheduler.pending()).toBe(0));
  },
};

export const PhoneSizes: Story = {
  parameters: { platform: "phone" },
  render: (args) => (
    <div className="sb-metro-actions" style={{ alignItems: "start" }}>
      <LiveTile
        {...args}
        name="Small"
        size="small"
        content={{ small: { layout: "icon", icon: { src: logo(71) } } }}
        badge={countBadge(4)}
        lang="ar-EG"
      />
      <LiveTile {...args} name="Medium" size="medium" content={weather} />
      <LiveTile {...args} name="Wide" size="wide" content={weather} badge={glyphBadge("alert")} />
    </div>
  ),
  play: async ({ canvas }) => {
    const medium = canvas.getByRole("button", { name: /^Medium/u });
    const wide = canvas.getByRole("button", { name: /^Wide/u });
    const frame = wide.closest(".sb-metro")?.getBoundingClientRect();
    if (!frame) throw new Error("Expected the phone frame around the tiles.");
    const bounds = wide.getBoundingClientRect();
    const gutter = frame.width * (24 / 480);
    await expect(bounds.width / medium.getBoundingClientRect().width).toBeCloseTo(432 / 210, 2);
    await expect(bounds.left - frame.left).toBeCloseTo(gutter, 0);
    await expect(frame.right - bounds.right).toBeCloseTo(gutter, 0);
    const small = canvas.getByRole("button", { name: "Small, ٤" });
    await expect(small).toBeVisible();
    await expect(small.querySelector(".metro-tile-icon-badge")).toHaveTextContent("٤");
    await expect(wide).toHaveAccessibleName(/Alert$/u);
  },
};

const flipMessage =
  "Lunch tomorrow? 午餐改到明天下午。請在中午前回覆，讓我知道你是否有空。 " +
  "We'll meet at the café by the ferry, then walk to the market together. " +
  "If the ferry is late, meet us at the green table by the entrance. " +
  "The café can hold our table until two, so call when you arrive and we'll come find you. " +
  "記得帶上次借的書。下雨的話，我們會留在咖啡店等你。";

export const PhoneFlip: Story = {
  args: { name: "Mail", size: "wide", lang: "" },
  parameters: { platform: "phone" },
  beforeEach: resetClock("flip"),
  render: (args) => (
    <LiveTile
      {...args}
      scheduler={clock("flip")}
      phoneTile={{
        style: "flip",
        title: "Mail",
        count: 5,
        image: { src: photo(220) },
        back: { title: "Ann Lee", body: flipMessage, image: { src: photo(180), alt: "Green table" } },
      }}
    />
  ),
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("button", { name: "Mail, Mail, 5" });
    await waitFor(() => expect(clock("flip").pending()).toBeGreaterThan(0));
    clock("flip").advance(10_000);
    await waitFor(() => expect(tile).toHaveAttribute("data-side", "back"));
    await expect(tile).toHaveAccessibleName(`Mail, ${flipMessage}, Ann Lee, Green table, 5`);
    await expect(tile.querySelector(".metro-tile-face--back img")).toBeInTheDocument();
    await expect(tile.querySelector(".metro-tile-face--back .metro-phone-tile-count")).toHaveTextContent("5");
    const message = tile.querySelector<HTMLElement>(".metro-phone-tile-back");
    const title = tile.querySelector<HTMLElement>(".metro-tile-face--back .metro-phone-tile-title");
    if (!message || !title) throw new Error("Expected the message and title on the back face.");
    const lineHeight = Number(getComputedStyle(message).lineHeight.replace(/px$/u, ""));
    const visibleLines = message.clientHeight / lineHeight;
    await expect(message.scrollHeight).toBeGreaterThan(message.clientHeight);
    await expect(visibleLines).toBeGreaterThan(1);
    await expect(visibleLines).toBeCloseTo(Math.round(visibleLines), 1);
    await expect(message.offsetTop + message.offsetHeight).toBeLessThanOrEqual(title.offsetTop);
  },
};

export const PhoneCycle: Story = {
  args: { name: "Photos", size: "wide" },
  parameters: { platform: "phone" },
  beforeEach: resetClock("cycle"),
  render: (args) => (
    <LiveTile
      {...args}
      scheduler={clock("cycle")}
      phoneTile={{
        style: "cycle",
        title: "Photos",
        images: [20, 140, 260].map((hue) => ({ src: photo(hue, 432, 210) })),
      }}
    />
  ),
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("button", { name: "Photos, Photos" });
    await expect(tile).toHaveAttribute("data-cycle", "0");
    await waitFor(() => expect(clock("cycle").pending()).toBeGreaterThan(0));
    clock("cycle").advance(6000);
    await waitFor(() => expect(tile).toHaveAttribute("data-cycle", "1"));
  },
};

export const PhoneMosaic: Story = {
  args: { name: "Photos" },
  parameters: { platform: "phone" },
  render: (args) => {
    const images = [20, 140, 260].map((hue) => ({ src: photo(hue) }));
    return (
      <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
        <LiveTile
          {...args}
          name="Medium mosaic"
          size="medium"
          content={{ medium: { layout: "image-collection", images } }}
          paused
        />
        <LiveTile
          {...args}
          name="Wide mosaic"
          size="wide"
          content={{ wide: { layout: "image-collection", images } }}
          paused
        />
      </div>
    );
  },
  play: async ({ canvas }) => {
    const medium = canvas.getByRole("button", { name: "Medium mosaic" });
    const wide = canvas.getByRole("button", { name: "Wide mosaic" });
    await expect(medium.querySelectorAll(".metro-tile-mosaic-cell")).toHaveLength(9);
    await expect(wide.querySelectorAll(".metro-tile-mosaic-cell")).toHaveLength(18);
  },
};

export const PhoneIconic: Story = {
  args: { name: "Messaging" },
  parameters: { platform: "phone" },
  render: (args) => (
    <div className="sb-metro-actions" style={{ alignItems: "start" }}>
      <LiveTile {...args} size="small" phoneTile={{ style: "iconic", count: 3, smallIcon: { src: logo(110) } }} />
      <LiveTile
        {...args}
        size="medium"
        phoneTile={{ style: "iconic", title: "Messaging", count: 3, icon: { src: logo(202) } }}
      />
      <LiveTile
        {...args}
        size="wide"
        phoneTile={{
          style: "iconic",
          title: "Messaging",
          count: 3,
          smallIcon: { src: logo(110) },
          lines: ["Ann Lee", "Lunch tomorrow?", "Let me know by 10"],
          background: "#1ba1e2",
        }}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Messaging, 3" })).toHaveAttribute("data-size", "small");
    await expect(
      canvas.getByRole("button", { name: "Messaging, Messaging, Ann Lee, Lunch tomorrow?, Let me know by 10, 3" }),
    ).toBeVisible();
  },
};
