import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn } from "storybook/test";

import { ContentTile } from "./content-tile.js";

const landscape = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><path fill="#a9c6d6" d="M0 0h320v180H0z"/><path fill="#496576" d="M0 150 98 42l55 75 48-35 119 56v42H0z"/><path fill="#366e62" d="M0 146c87-16 212-27 320-6v40H0z"/></svg>',
)}`;

const meta = {
  title: "Tiles/ContentTile",
  component: ContentTile,
  args: {
    title: "Coast",
    description: "14 photographs",
    href: "#coast-album",
    media: <img src={landscape} alt="" width={320} height={180} />,
  },
  parameters: { layout: "padded" },
  render: (args) => (
    <div style={{ maxInlineSize: 320 }}>
      <ContentTile {...args} />
    </div>
  ),
} satisfies Meta<typeof ContentTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const tile = canvas.getByRole("link", { name: "Coast 14 photographs" });
    await expect(tile).toHaveAttribute("href", "#coast-album");
    await expect(tile.querySelector("img")).toHaveAttribute("alt", "");
    await expect(tile.getAnimations({ subtree: true })).toHaveLength(0);
    const { width, height } = tile.getBoundingClientRect();
    await expect(width).toBeGreaterThanOrEqual(48);
    await expect(height).toBeGreaterThanOrEqual(48);
    await userEvent.tab();
    await expect(tile).toHaveFocus();
    await expect(getComputedStyle(tile).outlineStyle).toBe("dotted");
    const activation = fn((event: MouseEvent) => event.preventDefault());
    tile.addEventListener("click", activation);
    try {
      await userEvent.keyboard("[Space]");
      await expect(activation).not.toHaveBeenCalled();
      await userEvent.keyboard("[Enter]");
      await userEvent.click(tile);
      await expect(activation).toHaveBeenCalledTimes(2);
    } finally {
      tile.removeEventListener("click", activation);
    }
  },
};

export const Selected: Story = {
  args: { selected: true, "aria-describedby": "coast-description" },
  render: (args) => (
    <div style={{ maxInlineSize: 320 }}>
      <ContentTile {...args} />
      <p id="coast-description">Available offline</p>
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const tile = canvas.getByRole("link", { name: "Coast 14 photographs" });
    await expect(tile).toHaveAttribute("data-selected", "true");
    await expect(tile).toHaveAccessibleDescription("Available offline Selected");
    const caption = tile.querySelector(".metro-content-tile-caption");
    if (!caption) throw new Error("Expected a tile caption");
    await expect(getComputedStyle(tile, "::after").borderTopStyle).toBe("solid");
    const selectedBackground = getComputedStyle(caption).backgroundColor;
    await userEvent.tab();
    await expect(tile).toHaveFocus();
    await expect(getComputedStyle(tile).outlineStyle).toBe("dotted");
    await expect(getComputedStyle(tile, "::after").borderTopStyle).toBe("solid");
    await expect(getComputedStyle(caption).backgroundColor).toBe(selectedBackground);
  },
};

export const Narrow: Story = {
  args: {
    title: "مجموعة الصور الساحلية وأرشيف الرحلات",
    description: "١٤ صورة",
    media: undefined,
    selected: true,
    selectedLabel: "محدد",
  },
  parameters: { platform: "phone" },
  render: (args) => (
    <div dir="rtl" style={{ inlineSize: "min(11rem, 100%)" }}>
      <ContentTile {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("link", { name: "مجموعة الصور الساحلية وأرشيف الرحلات ١٤ صورة" });
    await expect(tile).toHaveAccessibleDescription("محدد");
    await expect(getComputedStyle(tile).direction).toBe("rtl");
    await expect(tile.scrollWidth).toBe(tile.clientWidth);
    await expect(tile.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
  },
};

export const Compact: Story = {
  args: { title: "A", description: 0, media: 0 },
  render: (args) => (
    <div style={{ display: "flex" }}>
      <ContentTile {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("link", { name: "0 A 0" });
    await expect(tile.getBoundingClientRect().width).toBeGreaterThanOrEqual(48);
    await expect(tile.querySelector(".metro-content-tile-media")).toHaveTextContent("0");
    await expect(tile.querySelector(".metro-content-tile-caption .metro-type--caption")).toHaveTextContent("0");
  },
};

export const DarkSelection: Story = {
  args: { selected: true },
  globals: { accent: "yellow", theme: "dark" },
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("link", { name: "Coast 14 photographs" });
    await expect(getComputedStyle(canvas.getByText("14 photographs")).color).toBe(getComputedStyle(tile).color);
  },
};

export const Disabled: Story = {
  args: { "aria-disabled": true, onClick: fn(), title: "Unavailable album" },
  render: (args) => (
    <div className="sb-metro-stack" style={{ maxInlineSize: 320 }}>
      <ContentTile {...args} />
      <Button style={{ justifySelf: "start" }}>Next action</Button>
    </div>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const tile = canvas.getByRole("link", { name: "Unavailable album 14 photographs" });
    await expect(tile).toHaveAttribute("aria-disabled", "true");
    await expect(tile).not.toHaveAttribute("href");
    await fireEvent.click(tile);
    await expect(args.onClick).not.toHaveBeenCalled();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Next action" })).toHaveFocus();
  },
};
