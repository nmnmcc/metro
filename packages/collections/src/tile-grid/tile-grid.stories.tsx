import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { expect, waitFor } from "storybook/test";
import { packTileGrid } from "./pack.js";
import { TileGrid, TileGridItem } from "./tile-grid.js";

interface Tile {
  readonly name: string;
  readonly rowSpan: number;
  readonly colSpan: number;
  readonly hue: number;
}

// Start-style sizes on a 70 px cell: small 1×1, medium 2×2, wide 4×2, large 4×4.
const tiles: Tile[] = [
  { name: "Mail", rowSpan: 2, colSpan: 4, hue: 250 },
  { name: "Calendar", rowSpan: 2, colSpan: 2, hue: 300 },
  { name: "Photos", rowSpan: 4, colSpan: 4, hue: 200 },
  { name: "Music", rowSpan: 2, colSpan: 2, hue: 20 },
  { name: "Maps", rowSpan: 1, colSpan: 1, hue: 140 },
  { name: "Alarms", rowSpan: 1, colSpan: 1, hue: 60 },
  { name: "Weather", rowSpan: 2, colSpan: 4, hue: 220 },
  { name: "Store", rowSpan: 2, colSpan: 2, hue: 120 },
  { name: "Camera", rowSpan: 1, colSpan: 1, hue: 0 },
  { name: "Notes", rowSpan: 1, colSpan: 1, hue: 280 },
  { name: "News", rowSpan: 2, colSpan: 2, hue: 340 },
];

function Start({ lanes, orientation }: { lanes: number; orientation: "vertical" | "horizontal" }): ReactElement {
  return (
    <TileGrid aria-label="Start" role="group" orientation={orientation} cellWidth={70} cellHeight={70} lanes={lanes}>
      {tiles.map((tile) => (
        <TileGridItem
          key={tile.name}
          rowSpan={tile.rowSpan}
          colSpan={tile.colSpan}
          data-tile={tile.name}
          style={{ display: "flex", alignItems: "flex-end", padding: 8, color: "#fff", background: `oklch(0.42 0.12 ${tile.hue})` }}
        >
          <span className="metro-type--caption">{tile.name}</span>
        </TileGridItem>
      ))}
    </TileGrid>
  );
}

const meta = {
  title: "Collections/TileGrid",
  component: Start,
  args: { lanes: 6, orientation: "vertical" },
  argTypes: { orientation: { control: "inline-radio", options: ["vertical", "horizontal"] } },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Mixed-size tiles on a uniform cell grid. Tiles span rows and columns; each takes the first free slot where it fits, so small tiles fill the holes larger ones leave. Tiles are 10 px apart.",
      },
    },
  },
} satisfies Meta<typeof Start>;

export default meta;
type Story = StoryObj<typeof meta>;

function placements(root: HTMLElement): { row: number; column: number }[] {
  const grid = root.querySelector<HTMLElement>(".metro-tile-grid");
  const origin = grid?.getBoundingClientRect() ?? new DOMRect();
  return Array.from(root.querySelectorAll<HTMLElement>("[data-tile]"), (tile) => {
    const rect = tile.getBoundingClientRect();
    return { row: Math.round((rect.top - origin.top) / 80), column: Math.round((rect.left - origin.left) / 80) };
  });
}

export const StartTiles: Story = {
  play: async ({ canvasElement }) => {
    const model = packTileGrid(tiles, 6);
    await waitFor(() =>
      expect(placements(canvasElement)).toEqual(model.placements.map(({ row, column }) => ({ row, column }))),
    );
    // A medium tile is two cells plus one gap.
    const calendar = canvasElement.querySelector<HTMLElement>('[data-tile="Calendar"]');
    await expect(Math.round(calendar?.getBoundingClientRect().width ?? 0)).toBe(150);
  },
};

export const Horizontal: Story = {
  args: { orientation: "horizontal", lanes: 8 },
  play: async ({ canvasElement }) => {
    const model = packTileGrid(tiles, 8, "horizontal");
    await waitFor(() =>
      expect(placements(canvasElement)).toEqual(model.placements.map(({ row, column }) => ({ row, column }))),
    );
  },
};

export const Phone: Story = {
  args: { lanes: 4, orientation: "horizontal" },
  parameters: { platform: "phone" },
};
