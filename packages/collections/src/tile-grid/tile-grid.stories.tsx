import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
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

function Start({
  lanes,
  orientation,
}: {
  lanes?: number | undefined;
  orientation: "vertical" | "horizontal";
}): ReactElement {
  const pans = orientation === "vertical";
  return (
    <div
      role={pans ? "region" : undefined}
      aria-label={pans ? "Start" : undefined}
      tabIndex={pans ? 0 : undefined}
      style={pans ? { overflowX: "auto" } : { maxInlineSize: 630 }}
    >
      <TileGrid data-testid="tile-grid" orientation={orientation} cellWidth={70} cellHeight={70} lanes={lanes}>
        {tiles.map((tile) => (
          <TileGridItem
            key={tile.name}
            rowSpan={tile.rowSpan}
            colSpan={tile.colSpan}
            data-tile={tile.name}
            style={{
              display: "flex",
              alignItems: "flex-end",
              padding: 8,
              color: "#fff",
              background: `oklch(0.42 0.12 ${tile.hue})`,
            }}
          >
            <span className="metro-type--caption">{tile.name}</span>
          </TileGridItem>
        ))}
      </TileGrid>
    </div>
  );
}

const meta = {
  title: "Collections/TileGrid",
  component: Start,
  args: { orientation: "vertical" },
  argTypes: { orientation: { control: "inline-radio", options: ["vertical", "horizontal"] } },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Tiles of different sizes share a grid of equal cells. Each tile covers one or more rows and columns and takes the first open space it fits. Small tiles can fill gaps left by larger ones. Leave 10 px between tiles.",
      },
    },
  },
} satisfies Meta<typeof Start>;

export default meta;
type Story = StoryObj<typeof meta>;

function placements(root: HTMLElement): { row: number; column: number }[] {
  const grid = root.querySelector<HTMLElement>(".metro-tile-grid");
  if (!grid) return [];
  const origin = grid.getBoundingClientRect();
  const rtl = getComputedStyle(grid).direction === "rtl";
  return Array.from(root.querySelectorAll<HTMLElement>("[data-tile]"), (tile) => {
    const rect = tile.getBoundingClientRect();
    const inlineStart = rtl ? origin.right - rect.right : rect.left - origin.left;
    return { row: Math.round((rect.top - origin.top) / 80), column: Math.round(inlineStart / 80) };
  });
}

export const StartTiles: Story = {
  args: { lanes: 6 },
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
  args: { orientation: "horizontal" },
  play: async ({ canvas, canvasElement }) => {
    const grid = canvas.getByTestId("tile-grid");
    const lanes = Math.max(1, Math.floor((grid.clientWidth + 10) / 80));
    const model = packTileGrid(tiles, lanes, "horizontal");
    await waitFor(() =>
      expect(placements(canvasElement)).toEqual(model.placements.map(({ row, column }) => ({ row, column }))),
    );
    await expect(grid.scrollWidth).toBe(grid.clientWidth);
  },
};

export const Phone: Story = {
  args: { lanes: 4, orientation: "horizontal" },
  parameters: { platform: "phone" },
  play: async ({ canvas }) => {
    const grid = canvas.getByTestId("tile-grid");
    const mail = canvas.getByText("Mail").parentElement;
    const styles = getComputedStyle(grid);
    const unit = Number(styles.getPropertyValue("--metro-wp").trim().replace(/px$/u, ""));
    await expect(Number(styles.columnGap.replace(/px$/u, ""))).toBeCloseTo(10 * unit, 2);
    await expect(mail?.getBoundingClientRect().width).toBeCloseTo(310 * unit, 0);
    await expect(grid.getAnimations({ subtree: true })).toHaveLength(0);

    const frame = grid.closest<HTMLElement>(".sb-metro");
    if (!frame) throw new Error("Expected a framed phone story.");
    const frameStart = frame.getBoundingClientRect().left + frame.clientLeft;
    const bounds = grid.getBoundingClientRect();
    await expect(bounds.left - frameStart).toBeCloseTo(24 * unit, 0);
    await expect(frameStart + frame.clientWidth - bounds.right).toBeCloseTo(24 * unit, 0);
    await expect(frame.scrollHeight).toBeGreaterThan(frame.clientHeight);
    await expect(frame).toHaveAttribute("tabindex", "0");
    try {
      frame.scrollTop = frame.scrollHeight;
      await expect(grid.getBoundingClientRect().bottom).toBeLessThanOrEqual(frame.getBoundingClientRect().bottom + 1);
    } finally {
      frame.scrollTop = 0;
    }
  },
};

export const FractionalLanes: Story = {
  args: { orientation: "horizontal", lanes: 0.5 },
  play: async ({ canvas }) => {
    const grid = canvas.getByTestId("tile-grid");
    const mail = canvas.getByText("Mail").parentElement;
    await expect(getComputedStyle(grid).gridTemplateColumns).toBe("70px");
    await expect(mail?.getBoundingClientRect().width).toBe(70);
  },
};

function ReflowTiles(): ReactElement {
  const [expanded, setExpanded] = useState(true);
  return (
    <TileGrid
      data-testid="tile-grid"
      dir="rtl"
      orientation="horizontal"
      cellWidth={70}
      cellHeight={70}
      style={{ inlineSize: expanded ? 358 : 245, maxInlineSize: "100%", columnGap: 24 }}
    >
      <TileGridItem colSpan={4}>
        <Button
          aria-pressed={expanded}
          onClick={() => setExpanded((previous) => !previous)}
          style={{ inlineSize: "100%", blockSize: "100%" }}
        >
          Wide layout
        </Button>
      </TileGridItem>
      <TileGridItem>Weather</TileGridItem>
    </TileGrid>
  );
}

export const Reflow: Story = {
  render: () => <ReflowTiles />,
  play: async ({ canvas, userEvent }) => {
    const grid = canvas.getByTestId("tile-grid");
    const button = canvas.getByRole("button", { name: "Wide layout" });
    const tile = button.parentElement;
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(getComputedStyle(button).outlineOffset).toBe("-4px");
    await userEvent.keyboard(" ");
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(button).toHaveFocus();
    await waitFor(() => expect(tile?.getBoundingClientRect().width).toBe(164));
    await expect(tile?.getBoundingClientRect().right).toBe(grid.getBoundingClientRect().right);
    await expect(grid.scrollWidth).toBe(grid.clientWidth);
    await userEvent.keyboard("{Enter}");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button).toHaveFocus();
    const columns = Math.max(1, Math.floor((grid.clientWidth + 24) / 94));
    await waitFor(() => expect(tile?.getBoundingClientRect().width).toBe(columns * 94 - 24));
  },
};

export const DenseReadingFlow: Story = {
  render: () => (
    <TileGrid data-testid="tile-grid" dir="rtl" orientation="horizontal" lanes={3} cellWidth={70} cellHeight={70}>
      <TileGridItem colSpan={2}>
        <Button>Mail</Button>
      </TileGridItem>
      <TileGridItem colSpan={2}>
        <Button>Photos</Button>
      </TileGridItem>
      <TileGridItem>
        <Button>Maps</Button>
      </TileGridItem>
    </TileGrid>
  ),
  play: async ({ canvas }) => {
    const grid = canvas.getByTestId("tile-grid");
    const mail = canvas.getByRole("button", { name: "Mail" });
    const maps = canvas.getByRole("button", { name: "Maps" });
    await expect(maps.getBoundingClientRect().top).toBe(mail.getBoundingClientRect().top);
    await expect(maps.getBoundingClientRect().right).toBeLessThan(mail.getBoundingClientRect().left);
    if (CSS.supports("reading-flow", "grid-rows")) {
      await expect(getComputedStyle(grid).getPropertyValue("reading-flow")).toBe("grid-rows");
    }
  },
};
