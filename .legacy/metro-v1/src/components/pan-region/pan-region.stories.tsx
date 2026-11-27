import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { ContentTile } from "../content-tile/content-tile.js";
import { HubSection } from "../hub-section/hub-section.js";
import { PanRegion } from "./pan-region.js";

const swatches = ["#2b6f8f", "#8fc1a9", "#b5683a", "#5a4a8c", "#3d7a46", "#a33b4f", "#476a9e", "#8a7a2d"];

const tiles = swatches.map((color, index) => (
  <ContentTile
    key={color}
    href={`#tile-${index}`}
    data-metro-anchor={`tile-${index}`}
    title={`Photo ${index + 1}`}
    media={<div style={{ aspectRatio: "3 / 2", background: color }} />}
    style={{ width: "15.625rem" }}
  />
));

const meta = {
  title: "Navigation/PanRegion",
  component: PanRegion,
  args: { label: "Browse photos", children: null },
  parameters: { layout: "fullscreen", controls: { exclude: ["children", "scrollRef"] } },
} satisfies Meta<typeof PanRegion>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Horizontal panning with wheel and keyboard (Arrow, Home/End, PageUp/PageDown). */
export const Horizontal: Story = {
  args: {
    style: { overflowX: "auto" },
    children: <div style={{ display: "flex", gap: 40, paddingInline: 20 }}>{tiles}</div>,
  },
  play: async ({ canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "Browse photos" });
    await waitFor(() => expect(region).toHaveAttribute("tabindex", "0"));
    region.focus();
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(region.scrollLeft).toBeGreaterThan(0));
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(region.scrollLeft).toBe(0));
  },
};

export const HubSections: Story = {
  args: {
    className: "sb-hub",
    children: (
      <div style={{ display: "flex", gap: 80, paddingInline: 20 }}>
        <HubSection label="Recent">
          <div style={{ display: "flex", gap: 10 }}>{tiles.slice(0, 3)}</div>
        </HubSection>
        <HubSection label="Albums">
          <div style={{ display: "flex", gap: 10 }}>{tiles.slice(3, 6)}</div>
        </HubSection>
      </div>
    ),
  },
};
