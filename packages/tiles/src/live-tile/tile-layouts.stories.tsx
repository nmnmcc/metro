import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { expect } from "storybook/test";
import { countBadge } from "../badge/badge-content.js";
import type { LargeTileLayout, MediumTileLayout, SmallTileLayout, TileImage, TileSize, WideTileLayout } from "../content/tile-content.js";
import { LiveTile } from "./live-tile.js";

/** Draws a photo stand-in on a canvas (no network). */
function photo(hue: number, width = 310, height = 310): TileImage {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return { src: "about:blank" };
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, `hsl(${hue} 65% 70%)`);
  gradient.addColorStop(1, `hsl(${hue + 40} 55% 30%)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  context.fillStyle = `hsl(${hue + 180} 35% 25%)`;
  context.beginPath();
  context.arc(width * 0.7, height * 0.35, Math.min(width, height) * 0.15, 0, Math.PI * 2);
  context.fill();
  return { src: canvas.toDataURL("image/png"), alt: `Photo ${hue}` };
}

function icon(): TileImage {
  const canvas = document.createElement("canvas");
  canvas.width = 120;
  canvas.height = 120;
  const context = canvas.getContext("2d");
  if (!context) return { src: "about:blank" };
  context.strokeStyle = "#fff";
  context.lineWidth = 10;
  context.strokeRect(15, 30, 90, 60);
  context.beginPath();
  context.moveTo(15, 30);
  context.lineTo(60, 66);
  context.lineTo(105, 30);
  context.stroke();
  return { src: canvas.toDataURL("image/png") };
}

const body = "The ferry leaves at noon from pier 52; bring a jacket for the crossing and a book for the wait.";
const lines = ["Ferry at noon", "Pier 52", "Bring a jacket", "Return at 6", "Dinner at 8", "Late train", "Home by 11", "Lights out", "Sleep", "Wake", "Coffee"];
const rows = (count: number): (readonly [string, string])[] =>
  Array.from({ length: count }, (_, index) => [`Team ${index + 1}`, `${(index * 7) % 30} pts`] as const);
const images = [20, 80, 140, 200, 260].map((hue) => photo(hue));

const medium: readonly MediumTileLayout[] = [
  { layout: "heading-lines", heading: "Lunch", lines: lines.slice(0, 3) },
  { layout: "heading-body", heading: "Lunch", body },
  { layout: "lines", lines: lines.slice(0, 4) },
  { layout: "body", body },
  { layout: "block", block: "27", label: "Friday" },
  { layout: "image", image: photo(200) },
  { layout: "peek-image", image: photo(40), back: { kind: "heading-lines", heading: "Lunch", lines: lines.slice(0, 3) } },
  { layout: "peek-image", image: photo(60), back: { kind: "heading-body", heading: "Lunch", body } },
  { layout: "peek-image", image: photo(80), back: { kind: "lines", lines: lines.slice(0, 4) } },
  { layout: "peek-image", image: photo(100), back: { kind: "body", body } },
];

const wide: readonly WideTileLayout[] = [
  { layout: "heading-lines", heading: "Itinerary", lines: lines.slice(0, 4) },
  { layout: "heading-body", heading: "Itinerary", body },
  { layout: "lines", lines: lines.slice(0, 5) },
  { layout: "body", body },
  { layout: "large-body", body },
  { layout: "columns", heading: "Standings", rows: rows(4), split: "even" },
  { layout: "columns", rows: rows(5), split: "even" },
  { layout: "columns", heading: "Standings", rows: rows(4), split: "wide-label" },
  { layout: "columns", rows: rows(5), split: "wide-label" },
  { layout: "columns", heading: "Standings", rows: rows(4), split: "narrow-label" },
  { layout: "columns", rows: rows(5), split: "narrow-label" },
  { layout: "block-lines", block: "12", label: "days", lines: lines.slice(0, 4) },
  { layout: "block-body", block: "12", label: "days", body },
  { layout: "image", image: photo(300, 310, 150) },
  { layout: "image-collection", images },
  { layout: "banner", image: photo(180, 310, 100), caption: { kind: "body", body } },
  { layout: "banner", image: photo(220, 310, 100), caption: { kind: "lines", lines: lines.slice(0, 2) } },
  { layout: "thumbnail", image: photo(10, 80, 80), text: { kind: "large-body", body } },
  { layout: "thumbnail", image: photo(30, 80, 80), text: { kind: "heading-lines", heading: "Ferry", lines: lines.slice(0, 4) } },
  { layout: "thumbnail", image: photo(50, 80, 80), text: { kind: "body", body } },
  { layout: "thumbnail", image: photo(70, 80, 80), text: { kind: "heading-body", heading: "Ferry", body } },
  { layout: "thumbnail-portrait", image: photo(90, 45, 65), heading: "Ferry", body },
  { layout: "peek-collection", images, back: { kind: "heading-body", heading: "Album", body } },
  { layout: "peek-collection", images, back: { kind: "heading-lines", heading: "Album", lines: lines.slice(0, 4) } },
  { layout: "peek-collection", images, back: { kind: "large-body", body } },
  { layout: "peek-collection", images, back: { kind: "body", body } },
  { layout: "peek-collection", images, back: { kind: "heading-body", heading: "Album", body }, thumbnail: photo(150, 80, 80) },
  { layout: "peek-collection", images, back: { kind: "large-body", body }, thumbnail: photo(170, 80, 80) },
  { layout: "peek-banner", image: photo(190, 310, 100), back: { kind: "body", body } },
  { layout: "peek-banner", image: photo(210, 310, 100), back: { kind: "lines", lines: lines.slice(0, 5) } },
  { layout: "peek-image", image: photo(230, 310, 150), back: { kind: "heading-body", heading: "Trip", body } },
  { layout: "peek-image", image: photo(250, 310, 150), back: { kind: "heading-lines", heading: "Trip", lines: lines.slice(0, 4) } },
  { layout: "peek-image", image: photo(270, 310, 150), back: { kind: "large-body", body } },
  { layout: "peek-image", image: photo(290, 310, 150), back: { kind: "body", body } },
  { layout: "peek-image", image: photo(310, 310, 150), back: { kind: "heading-body", heading: "Trip", body }, thumbnail: photo(330, 80, 80) },
  { layout: "peek-image", image: photo(350, 310, 150), back: { kind: "large-body", body }, thumbnail: photo(10, 80, 80) },
];

const large: readonly LargeTileLayout[] = [
  { layout: "heading-lines", heading: "Agenda", lines: lines.slice(0, 9) },
  { layout: "columns", heading: "Standings", rows: rows(9), split: "even" },
  { layout: "lines", lines },
  { layout: "columns", rows: rows(11), split: "even" },
  { layout: "columns", heading: "Standings", rows: rows(9), split: "wide-label" },
  { layout: "columns", rows: rows(11), split: "wide-label" },
  { layout: "columns", heading: "Standings", rows: rows(9), split: "narrow-label" },
  { layout: "columns", rows: rows(11), split: "narrow-label" },
  { layout: "headline", heading: "Harbor festival this weekend", subheadings: ["Saturday", "Sunday"], lines: ["Boats from 10", "Fireworks at 9"] },
  { layout: "list", items: [0, 1, 2].map((index) => ({ kind: "heading-lines", heading: `Message ${index + 1}`, lines: lines.slice(index, index + 2) }) as const) },
  { layout: "list", items: [0, 1, 2].map(() => ({ kind: "body", body }) as const) },
  { layout: "list", items: [0, 1, 2].map((index) => ({ kind: "heading-body", heading: `Message ${index + 1}`, body }) as const) },
  { layout: "block-summary", heading: "Marathon training", lines: ["Week 6 of 16", "On track"], details: ["Run 8 km", "Stretch", "Rest day", "Long run Sunday"], block: "42", label: "km" },
  { layout: "block-image", image: photo(200), block: "31", headings: ["Sunny", "Light wind"], details: ["High 31°", "Low 22°", "UV 8", "Rain 0%"] },
  { layout: "image", image: photo(120) },
  { layout: "image-collection", images },
  { layout: "image-collection", images, caption: { kind: "body", body } },
  { layout: "image-collection", images, caption: { kind: "lines", lines: lines.slice(0, 2) } },
  { layout: "banner", image: photo(140, 310, 250), caption: { kind: "body", body } },
  { layout: "banner", image: photo(160, 310, 250), caption: { kind: "lines", lines: lines.slice(0, 2) } },
  { layout: "overlay", image: photo(180), text: { kind: "body", body } },
  { layout: "overlay", image: photo(200), heading: "Harbor festival", text: { kind: "body", body } },
  { layout: "overlay", image: photo(220), heading: "Harbor festival", text: { kind: "lines", lines: lines.slice(0, 3) } },
  ...([
    [false, "start", { kind: "heading-lines", heading: "Ann", lines: lines.slice(0, 2) }],
    [false, "start", { kind: "body", body }],
    [false, "start", { kind: "heading-body", heading: "Ann", body }],
    [false, "end", { kind: "heading-body", heading: "Ann", body }],
    [true, "start", { kind: "lines", lines: lines.slice(0, 2) }],
  ] as const).map(
    ([heading, placement, text]): LargeTileLayout => ({
      layout: "thumbnail-list",
      ...(heading ? { heading: "Inbox" } : {}),
      placement,
      items: [0, 1, 2].map((index) => ({ image: photo(40 * index, placement === "end" ? 45 : 60, placement === "end" ? 65 : 60), text })),
    }),
  ),
  { layout: "thumbnail-summary", image: photo(240, 80, 80), heading: "Ferry", body, line: "Pier 52" },
];

const small: readonly SmallTileLayout[] = [
  { layout: "image", image: photo(30, 71, 71) },
  { layout: "icon", icon: icon() },
];

function Gallery<L extends { layout: string }>({ size, layouts }: { size: TileSize; layouts: readonly L[] }): ReactElement {
  return (
    <ul style={{ display: "flex", flexWrap: "wrap", gap: 20, padding: 0, margin: 0, listStyle: "none" }}>
      {layouts.map((layout, index) => (
        <li key={index} style={{ display: "grid", gap: 5, justifyItems: "start" }}>
          <LiveTile name={`${size} ${index + 1}`} size={size} content={{ [size]: layout }} paused badge={index === 0 ? countBadge(8) : null} />
          <span className="metro-type--caption">{layout.layout}</span>
        </li>
      ))}
    </ul>
  );
}

const meta = {
  title: "Tiles/TileLayouts",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Every tile layout family at every size: text, block, columns, images, image collections, banners, thumbnails, lists, overlays and peeks. Peeks are paused on their front face here.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Medium: Story = {
  render: () => <Gallery size="medium" layouts={medium} />,
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button")).toHaveLength(medium.length);
    await expect(canvas.getByRole("button", { name: "medium 5, 27 Friday" })).toBeVisible();
  },
};

export const Wide: Story = {
  render: () => <Gallery size="wide" layouts={wide} />,
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button")).toHaveLength(wide.length);
    await expect(canvas.getByRole("button", { name: /^wide 6, Standings, Team 1 0 pts/ })).toBeVisible();
  },
};

export const Large: Story = {
  render: () => <Gallery size="large" layouts={large} />,
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button")).toHaveLength(large.length);
  },
};

export const PhoneSmallAndMedium: Story = {
  parameters: { platform: "phone" },
  render: () => (
    <div style={{ display: "grid", gap: 24, padding: 24 }}>
      <Gallery size="small" layouts={small} />
      <Gallery size="medium" layouts={medium} />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "small 2" })).toHaveAttribute("data-layout", "icon");
  },
};

export const PhoneWide: Story = {
  parameters: { platform: "phone" },
  render: () => (
    <div style={{ padding: 24 }}>
      <Gallery size="wide" layouts={[...wide, { layout: "icon-text", icon: icon(), heading: "Ann Lee", lines: ["Lunch tomorrow?", "Let me know"] }]} />
    </div>
  ),
  play: async ({ canvas }) => {
    // Column layouts are desktop only: the phone shows the default face.
    await expect(canvas.getByRole("button", { name: "wide 6" })).toHaveAttribute("data-layout", "default");
  },
};
