import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, fn, waitFor } from "storybook/test";
import type { ItemGroup } from "../shared/types.js";
import { GridView } from "./grid-view.js";
import type { GridViewProps } from "./grid-view.js";

interface Photo {
  readonly id: string;
  readonly title: string;
  readonly album: string;
  readonly hue: number;
}

const places = ["Coast", "Harbor", "Ridge", "Meadow", "Canyon", "Lagoon", "Glacier", "Orchard", "Dunes", "Fjord"];
const albums = ["Summer", "Winter", "Riverside", "City nights", "Family"];

function photos(count: number): Photo[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `ph${index + 1}`,
    title: `${places[index % places.length]} ${Math.floor(index / places.length) + 1}`,
    album: albums[(index * 3) % albums.length] ?? "Summer",
    hue: (index * 37) % 360,
  }));
}

const library = photos(24);

function PhotoTile({ photo, size = 150 }: { photo: Photo; size?: number }): ReactElement {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-end",
        inlineSize: size,
        blockSize: size,
        padding: 10,
        color: "#fff",
        background: `oklch(0.42 0.1 ${photo.hue})`,
      }}
    >
      <span className="metro-type--caption">{photo.title}</span>
    </div>
  );
}

const base: GridViewProps<Photo> = {
  "aria-label": "Photos",
  items: library,
  getKey: (photo) => photo.id,
  getLabel: (photo) => photo.title,
  renderItem: (photo) => <PhotoTile photo={photo} />,
  style: { blockSize: 480 },
};

function Controlled(props: Partial<GridViewProps<Photo>>): ReactElement {
  const [selected, setSelected] = useState<readonly string[]>(props.defaultSelectedKeys ?? []);
  return (
    <>
      <GridView<Photo> {...base} {...props} selectedKeys={selected} onSelectionChange={setSelected} />
      <output className="metro-type--caption" data-testid="selection">
        {selected.join(",") || "none"}
      </output>
    </>
  );
}

const meta = {
  title: "Collections/GridView",
  component: Controlled,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A horizontally panning grid that fills columns top to bottom, with groups side by side. The mouse wheel pans it; arrow keys move in two dimensions; selected items show the accent border and corner check mark.",
      },
    },
  },
} satisfies Meta<typeof Controlled>;

export default meta;
type Story = StoryObj<typeof meta>;

const posinset = (): number => Number(document.activeElement?.getAttribute("aria-posinset"));

export const Photos: Story = {
  args: { selectionMode: "multiple" },
  play: async ({ canvas, userEvent }) => {
    const listbox = canvas.getByRole("listbox", { name: "Photos" });
    await expect(listbox).toHaveAttribute("aria-orientation", "horizontal");
    await waitFor(() => expect(canvas.getAllByRole("option").length).toBeGreaterThan(0));
    const first = canvas.getAllByRole("option")[0] as HTMLElement;
    const second = canvas.getAllByRole("option")[1] as HTMLElement;
    // Columns fill top to bottom: the second item sits under the first.
    await expect(second.getBoundingClientRect().top).toBeGreaterThan(first.getBoundingClientRect().top);
    await expect(Math.round(second.getBoundingClientRect().left)).toBe(Math.round(first.getBoundingClientRect().left));
    // 10 px between blocks.
    await expect(Math.round(second.getBoundingClientRect().top - first.getBoundingClientRect().bottom)).toBe(10);
    await userEvent.click(first);
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("ph1"));
    // Two-dimensional arrow keys: down within the column, right to the next column.
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(posinset()).toBe(2));
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(posinset()).toBe(5));
    await userEvent.keyboard(" ");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("ph1,ph5"));
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(posinset()).toBe(library.length));
  },
};

export const WheelPansHorizontally: Story = {
  args: { items: photos(200), "aria-label": "Camera roll" },
  play: async ({ canvas }) => {
    const listbox = canvas.getByRole("listbox").closest(".metro-grid-view-viewport") as HTMLElement;
    await waitFor(() => expect(listbox.scrollWidth).toBeGreaterThan(listbox.clientWidth));
    listbox.dispatchEvent(new WheelEvent("wheel", { deltaY: 300, bubbles: true, cancelable: true }));
    await waitFor(() => expect(Math.abs(listbox.scrollLeft)).toBeGreaterThan(0));
    // Columns are virtualized.
    await expect(canvas.getAllByRole("option").length).toBeLessThan(120);
    await expect(canvas.getAllByRole("option")[0]).toHaveAttribute("aria-setsize", "200");
  },
};

function byAlbum(list: readonly Photo[]): ItemGroup<Photo>[] {
  return albums.map((album) => ({ key: album, items: list.filter((photo) => photo.album === album) }));
}

export const GroupedSections: Story = {
  args: {
    groups: byAlbum(photos(40)),
    onGroupHeaderClick: fn(),
    onItemClick: fn(),
    selectionMode: "extended",
    "aria-label": "Albums",
  },
  play: async ({ args, canvas, userEvent }) => {
    await waitFor(() => expect(canvas.getAllByRole("group").length).toBeGreaterThan(1));
    await expect(canvas.getAllByRole("group")[0]).toHaveAccessibleName("Summer");
    const header = canvas.getByRole("button", { name: "Summer" });
    await expect(header).toHaveAttribute("data-metro-anchor", "Summer");
    await userEvent.click(header);
    await expect(args.onGroupHeaderClick).toHaveBeenCalledWith(expect.objectContaining({ key: "Summer" }));
    // Arrow down from the header reaches the group's first item; up goes back to the header.
    header.focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(posinset()).toBe(1));
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() => expect(document.activeElement).toBe(header));
    // Groups are 80 px apart.
    const groups = canvas.getAllByRole("button");
    const second = groups[1] as HTMLElement;
    const firstGroupItems = canvas
      .getAllByRole("option")
      .filter((option) => canvas.getByRole("group", { name: "Summer" }).contains(option));
    const rightEdge = Math.max(...firstGroupItems.map((option) => option.getBoundingClientRect().right));
    await expect(Math.round(second.getBoundingClientRect().left - rightEdge)).toBe(80);
    // Item click opens; Ctrl+click selects.
    const item = canvas.getAllByRole("option")[0] as HTMLElement;
    await userEvent.click(item);
    await expect(args.onItemClick).toHaveBeenCalledOnce();
    await userEvent.keyboard("{Control>}");
    await userEvent.click(item);
    await userEvent.keyboard("{/Control}");
    await waitFor(() => expect(item).toHaveAttribute("aria-selected", "true"));
  },
};

function Reorderable(): ReactElement {
  const [items, setItems] = useState(library.slice(0, 9));
  return (
    <GridView<Photo>
      {...base}
      aria-label="Favorites"
      items={items}
      reorderable
      onReorder={({ items: next }) => setItems(next)}
    />
  );
}

export const Reorder: Story = {
  render: () => <Reorderable />,
  play: async ({ canvas, userEvent }) => {
    await waitFor(() => expect(canvas.getAllByRole("option").length).toBe(9));
    (canvas.getAllByRole("option")[0] as HTMLElement).focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("Coast 1 moved to position 2 of 9."));
    await waitFor(() => expect(canvas.getAllByRole("option")[1]).toHaveTextContent("Coast 1"));
  },
};

export const SemanticZoomOverview: Story = {
  args: {
    items: albums.map((album, index) => ({ id: album, title: album, album, hue: index * 70 })),
    "aria-label": "Album overview",
    selectionMode: "none",
    onItemClick: fn(),
  },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getAllByRole("option")).toHaveLength(albums.length));
    await expect(canvas.getAllByRole("option")[1]).toHaveAttribute("data-metro-anchor", "Winter");
    await expect(canvas.getByRole("listbox").closest("[data-metro-pan]")).not.toBeNull();
  },
};

export const Phone: Story = {
  args: { selectionMode: "multiple", cellWidth: 110, cellHeight: 110, renderItem: (photo) => <PhotoTile photo={photo} size={110} /> },
  parameters: { platform: "phone" },
  play: async ({ canvas, userEvent }) => {
    await waitFor(() => expect(canvas.getAllByRole("option").length).toBeGreaterThan(2));
    // Phone grids scroll vertically and fill rows along the inline axis.
    await waitFor(() => {
      const [first, second] = canvas.getAllByRole("option");
      expect(Math.round(second?.getBoundingClientRect().top ?? 0)).toBe(Math.round(first?.getBoundingClientRect().top ?? 1));
    });
    const [a] = canvas.getAllByRole("option") as HTMLElement[];
    await userEvent.click(a as HTMLElement);
    await waitFor(() => expect(a).toHaveAttribute("aria-selected", "true"));
    await expect(a?.querySelector(".metro-selection-check")).not.toBeNull();
  },
};
