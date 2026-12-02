import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { expect, fn } from "storybook/test";

import { countBadge } from "../badge/badge-content.js";
import { validateTileContent } from "../content/tile-content.js";
import type {
  LargeTileLayout,
  MediumTileLayout,
  SmallTileLayout,
  TileImage,
  TileLayout,
  TileSize,
  WideTileLayout,
} from "../content/tile-content.js";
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
const lines = [
  "Ferry at noon",
  "Pier 52",
  "Bring a jacket",
  "Return at 6",
  "Dinner at 8",
  "Late train",
  "Home by 11",
  "Lights out",
  "Sleep",
  "Wake",
  "Coffee",
];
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
  {
    layout: "peek-image",
    image: photo(40),
    back: { kind: "heading-lines", heading: "Lunch", lines: lines.slice(0, 3) },
  },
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
  {
    layout: "thumbnail",
    image: photo(30, 80, 80),
    text: { kind: "heading-lines", heading: "Ferry", lines: lines.slice(0, 4) },
  },
  { layout: "thumbnail", image: photo(50, 80, 80), text: { kind: "body", body } },
  { layout: "thumbnail", image: photo(70, 80, 80), text: { kind: "heading-body", heading: "Ferry", body } },
  { layout: "thumbnail-portrait", image: photo(90, 45, 65), heading: "Ferry", body },
  { layout: "peek-collection", images, back: { kind: "heading-body", heading: "Album", body } },
  { layout: "peek-collection", images, back: { kind: "heading-lines", heading: "Album", lines: lines.slice(0, 4) } },
  { layout: "peek-collection", images, back: { kind: "large-body", body } },
  { layout: "peek-collection", images, back: { kind: "body", body } },
  {
    layout: "peek-collection",
    images,
    back: { kind: "heading-body", heading: "Album", body },
    thumbnail: photo(150, 80, 80),
  },
  { layout: "peek-collection", images, back: { kind: "large-body", body }, thumbnail: photo(170, 80, 80) },
  { layout: "peek-banner", image: photo(190, 310, 100), back: { kind: "body", body } },
  { layout: "peek-banner", image: photo(210, 310, 100), back: { kind: "lines", lines: lines.slice(0, 5) } },
  { layout: "peek-image", image: photo(230, 310, 150), back: { kind: "heading-body", heading: "Trip", body } },
  {
    layout: "peek-image",
    image: photo(250, 310, 150),
    back: { kind: "heading-lines", heading: "Trip", lines: lines.slice(0, 4) },
  },
  { layout: "peek-image", image: photo(270, 310, 150), back: { kind: "large-body", body } },
  { layout: "peek-image", image: photo(290, 310, 150), back: { kind: "body", body } },
  {
    layout: "peek-image",
    image: photo(310, 310, 150),
    back: { kind: "heading-body", heading: "Trip", body },
    thumbnail: photo(330, 80, 80),
  },
  {
    layout: "peek-image",
    image: photo(350, 310, 150),
    back: { kind: "large-body", body },
    thumbnail: photo(10, 80, 80),
  },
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
  {
    layout: "headline",
    heading: "Harbor festival this weekend",
    subheadings: ["Saturday", "Sunday"],
    lines: ["Boats from 10", "Fireworks at 9"],
  },
  {
    layout: "list",
    items: [0, 1, 2].map(
      (index) =>
        ({ kind: "heading-lines", heading: `Message ${index + 1}`, lines: lines.slice(index, index + 2) }) as const,
    ),
  },
  { layout: "list", items: [0, 1, 2].map(() => ({ kind: "body", body }) as const) },
  {
    layout: "list",
    items: [0, 1, 2].map((index) => ({ kind: "heading-body", heading: `Message ${index + 1}`, body }) as const),
  },
  {
    layout: "block-summary",
    heading: "Marathon training",
    lines: ["Week 6 of 16", "On track"],
    details: ["Run 8 km", "Stretch", "Rest day", "Long run Sunday"],
    block: "42",
    label: "km",
  },
  {
    layout: "block-image",
    image: photo(200),
    block: "31",
    headings: ["Sunny", "Light wind"],
    details: ["High 31°", "Low 22°", "UV 8", "Rain 0%"],
  },
  { layout: "image", image: photo(120) },
  { layout: "image-collection", images },
  { layout: "image-collection", images, caption: { kind: "body", body } },
  { layout: "image-collection", images, caption: { kind: "lines", lines: lines.slice(0, 2) } },
  { layout: "banner", image: photo(140, 310, 250), caption: { kind: "body", body } },
  { layout: "banner", image: photo(160, 310, 250), caption: { kind: "lines", lines: lines.slice(0, 2) } },
  { layout: "overlay", image: photo(180), text: { kind: "body", body } },
  { layout: "overlay", image: photo(200), heading: "Harbor festival", text: { kind: "body", body } },
  {
    layout: "overlay",
    image: photo(220),
    heading: "Harbor festival",
    text: { kind: "lines", lines: lines.slice(0, 3) },
  },
  ...(
    [
      [false, "start", { kind: "heading-lines", heading: "Ann", lines: lines.slice(0, 2) }],
      [false, "start", { kind: "body", body }],
      [false, "start", { kind: "heading-body", heading: "Ann", body }],
      [false, "end", { kind: "heading-body", heading: "Ann", body }],
      [true, "start", { kind: "lines", lines: lines.slice(0, 2) }],
    ] as const
  ).map(([heading, placement, text]): LargeTileLayout => {
    const items = [0, 1, 2].map((index) => ({
      image: photo(40 * index, placement === "end" ? 45 : 60, placement === "end" ? 65 : 60),
      text,
    }));
    return heading
      ? { layout: "thumbnail-list", heading: "Inbox", placement, items }
      : { layout: "thumbnail-list", placement, items };
  }),
  { layout: "thumbnail-summary", image: photo(240, 80, 80), heading: "Ferry", body, line: "Pier 52" },
];

const small: readonly SmallTileLayout[] = [
  { layout: "image", image: photo(30, 71, 71) },
  { layout: "icon", icon: icon() },
];

function Gallery({ size, layouts }: { size: TileSize; layouts: readonly TileLayout[] }): ReactElement {
  return (
    <ul style={{ display: "flex", flexWrap: "wrap", gap: 20, padding: 0, margin: 0, listStyle: "none" }}>
      {layouts.map((layout, index) => (
        <li key={index} style={{ display: "grid", gap: 5, justifyItems: "start" }}>
          <LiveTile
            name={`${size} ${index + 1}`}
            size={size}
            content={validateTileContent({ [size]: layout })}
            paused
            badge={index === 0 ? countBadge(8) : null}
          />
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
          "See each tile layout at every size, with text, blocks, columns, images, image collections, banners, thumbnails, lists, overlays, and peeks. Peeks stay on their front face in these stories.",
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
    const tile = canvas.getByRole("button", { name: /^wide 6, Standings, Team 1 0 pts/u });
    await expect(tile).toBeVisible();
    const columns = tile.querySelector(".metro-tile-columns");
    if (!columns) throw new Error("Expected standings columns");
    const tileBounds = tile.getBoundingClientRect();
    const cells = Array.from(columns.children, (cell) => cell.getBoundingClientRect());
    await expect(cells).toHaveLength(8);
    await expect(cells.every((cell) => cell.left > tileBounds.left && cell.right < tileBounds.right)).toBe(true);
    await expect(cells.every((cell) => cell.bottom < tileBounds.bottom)).toBe(true);
    await expect(canvas.getByRole("button", { name: /^wide 16, .*Photo 180$/u })).toBeVisible();
    const peek = canvas.getByRole("button", { name: "wide 31, Photo 230" });
    await expect(peek).toHaveAttribute("data-side", "front");
    await expect(peek.getAnimations({ subtree: true })).toHaveLength(0);
  },
};

export const Large: Story = {
  render: () => <Gallery size="large" layouts={large} />,
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button")).toHaveLength(large.length);
    const thumbnailSummary = canvas.getByRole("button", { name: /^large 29, Ferry, .*Photo 240$/u });
    const thumbnail = thumbnailSummary.querySelector(".metro-tile-thumbnail");
    if (!thumbnail) throw new Error("Expected a summary thumbnail");
    const bounds = thumbnail.getBoundingClientRect();
    await expect(bounds.width).toBeGreaterThan(0);
    await expect(bounds.width).toBeCloseTo(bounds.height, 0);
  },
};

const openStandings = fn();

export const BrandedColumnsRtl: Story = {
  render: () => (
    <div dir="rtl" lang="ar">
      <LiveTile
        name="نتائج الدوري"
        size="wide"
        brandLogo={icon().src}
        content={{
          wide: {
            layout: "columns",
            heading: "الترتيب",
            split: "wide-label",
            rows: [
              ["فريق المدينة", "٢١ نقطة"],
              ["فريق الميناء", "١٤ نقطة"],
              ["فريق النهر", "٧ نقاط"],
              ["فريق الحديقة", "٠ نقطة"],
            ],
          },
        }}
        onClick={openStandings}
        paused
      />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const tile = canvas.getByRole("button", { name: /^نتائج الدوري, الترتيب, .*فريق الحديقة ٠ نقطة$/u });
    const brand = tile.querySelector(".metro-live-tile-brand-logo");
    const columns = tile.querySelector<HTMLElement>(".metro-tile-columns");
    const label = columns?.children[0];
    const score = columns?.children[1];
    if (!brand || !columns || !label || !score) throw new Error("Expected standings and brand logo");
    const bounds = columns.getBoundingClientRect();
    await expect(bounds.height).toBeGreaterThan(0);
    await expect(bounds.bottom).toBeLessThan(brand.getBoundingClientRect().top);
    const rowHeight = label.getBoundingClientRect().height;
    await expect(rowHeight).toBeGreaterThan(0);
    await expect(bounds.height % rowHeight).toBeCloseTo(0, 0);
    await expect(label.getBoundingClientRect().left).toBeGreaterThan(score.getBoundingClientRect().left);
    tile.focus();
    await expect(tile).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(openStandings).toHaveBeenCalledTimes(1);
  },
};

export const PhoneSmallAndMedium: Story = {
  parameters: { platform: "phone" },
  render: () => (
    <div className="sb-metro-stack">
      <Gallery size="small" layouts={small} />
      <Gallery size="medium" layouts={medium} />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "small 2" })).toHaveAttribute("data-layout", "icon");
    const peek = canvas.getByRole("button", { name: "medium 7, Photo 40" });
    await expect(peek).toHaveAttribute("data-side", "front");
    await expect(peek.getAnimations({ subtree: true })).toHaveLength(0);
  },
};

export const PhoneBlockInSquareSlot: Story = {
  parameters: { platform: "phone" },
  render: () => (
    <LiveTile
      name="Weather"
      size="wide"
      content={{ wide: { layout: "block-lines", block: "18°", label: "Port Ellery", lines: ["Partly cloudy"] } }}
      style={{ inlineSize: 220, blockSize: 220 }}
    />
  ),
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("button", { name: "Weather, Partly cloudy, 18° Port Ellery" });
    const text = tile.querySelector(".metro-tile-text");
    const block = tile.querySelector(".metro-tile-block");
    if (!text || !block) throw new Error("Expected the forecast and temperature.");
    await document.fonts.ready;
    await expect(block.getBoundingClientRect().left).toBeGreaterThan(text.getBoundingClientRect().right);
    await expect(block.scrollWidth).toBe(block.clientWidth);
  },
};

export const PhoneWide: Story = {
  parameters: { platform: "phone" },
  render: () => (
    <Gallery
      size="wide"
      layouts={[
        ...wide,
        { layout: "icon-text", icon: icon(), heading: "Ann Lee", lines: ["Lunch tomorrow?", "Let me know"] },
      ]}
    />
  ),
  play: async ({ canvas }) => {
    // Column layouts are desktop only: the phone shows the default face.
    await expect(canvas.getByRole("button", { name: "wide 6" })).toHaveAttribute("data-layout", "default");
    const itinerary = canvas.getByRole("button", { name: /^wide 1, Itinerary/u });
    const lastLine = itinerary.querySelector(".metro-tile-text > .metro-tile-line:last-child");
    const brand = itinerary.querySelector(".metro-live-tile-name");
    if (!lastLine || !brand) throw new Error("Expected the itinerary and its brand name");
    const lastLineBounds = lastLine.getBoundingClientRect();
    const itineraryBounds = itinerary.getBoundingClientRect();
    await expect(lastLineBounds.left).toBeGreaterThan(itineraryBounds.left);
    await expect(lastLineBounds.right).toBeLessThan(itineraryBounds.right);
    await expect(lastLineBounds.bottom).toBeLessThan(brand.getBoundingClientRect().top);
    const tile = canvas.getByRole("button", { name: /^wide 18, The ferry leaves/u });
    await expect(tile).not.toHaveAccessibleName(/Photo 10/u);
    const thumbnail = tile.querySelector(".metro-tile-thumbnail");
    if (!thumbnail) throw new Error("Expected the wide desktop thumbnail");
    await expect(thumbnail).not.toBeVisible();
  },
};
