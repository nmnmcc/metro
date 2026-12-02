import { MetroProvider } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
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
    <div className="sb-metro-stack">
      <GridView<Photo> {...base} {...props} selectedKeys={selected} onSelectionChange={setSelected} />
      <output className="metro-type--caption" data-testid="selection">
        {selected.join(",") || "none"}
      </output>
    </div>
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
          "This grid fills columns from top to bottom and puts groups side by side. Turn the mouse wheel to pan sideways. Use arrows to move across rows and columns. A selected item has an accent border and a check mark in the corner.",
      },
    },
  },
} satisfies Meta<typeof Controlled>;

export default meta;
type Story = StoryObj<typeof meta>;

const posinset = (): number => Number(document.activeElement?.getAttribute("aria-posinset"));

export const Photos: Story = {
  args: { selectionMode: "multiple", ref: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const listbox = canvas.getByRole("listbox", { name: "Photos" });
    await expect(listbox).toHaveAttribute("aria-orientation", "horizontal");
    await expect(args.ref).toHaveBeenCalledWith(listbox.closest(".metro-grid-view"));
    const first = await canvas.findByRole("option", { name: "Coast 1" });
    const second = canvas.getByRole("option", { name: "Harbor 1" });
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
    const viewport = canvas.getByRole("listbox").closest<HTMLElement>(".metro-grid-view-viewport");
    if (!viewport) throw new Error("Expected a scrolling grid");
    await waitFor(() => expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth));
    viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: 300, bubbles: true, cancelable: true }));
    await waitFor(() => expect(viewport.scrollLeft).toBeGreaterThan(0));
    // Columns are virtualized.
    await expect(canvas.getAllByRole("option").length).toBeLessThan(120);
    await expect(canvas.getAllByRole("option")[0]).toHaveAttribute("aria-setsize", "200");

    viewport.scrollLeft = viewport.scrollWidth;
    const atEnd = new WheelEvent("wheel", { deltaY: 40, bubbles: true, cancelable: true });
    viewport.dispatchEvent(atEnd);
    await expect(atEnd.defaultPrevented).toBe(false);
    const towardStart = new WheelEvent("wheel", { deltaY: -40, bubbles: true, cancelable: true });
    viewport.dispatchEvent(towardStart);
    await expect(towardStart.defaultPrevented).toBe(true);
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
    const bounds = header.getBoundingClientRect();
    await expect(header.contains(document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + 12))).toBe(
      true,
    );
    await userEvent.click(header);
    await expect(args.onGroupHeaderClick).toHaveBeenCalledWith(expect.objectContaining({ key: "Summer" }));
    // Arrow down from the header reaches the group's first item; up goes back to the header.
    header.focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(posinset()).toBe(1));
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() => expect(document.activeElement).toBe(header));
    // Groups are 80 px apart.
    const second = canvas.getByRole("button", { name: "Winter" });
    const firstGroupItems = canvas
      .getAllByRole("option")
      .filter((option) => canvas.getByRole("group", { name: "Summer" }).contains(option));
    const rightEdge = Math.max(...firstGroupItems.map((option) => option.getBoundingClientRect().right));
    await expect(Math.round(second.getBoundingClientRect().left - rightEdge)).toBe(80);
    // Item click opens; Ctrl+click selects.
    const item = canvas.getByRole("option", { name: "Coast 1" });
    await userEvent.click(item);
    await expect(args.onItemClick).toHaveBeenCalledOnce();
    await userEvent.keyboard("{Control>}");
    await userEvent.click(item);
    await userEvent.keyboard("{/Control}");
    await waitFor(() => expect(item).toHaveAttribute("aria-selected", "true"));
  },
};

export const VirtualizedHeaders: Story = {
  globals: { locale: "ar" },
  args: {
    groups: [
      { key: "Saved", items: [] },
      { key: "Recent", items: [] },
      ...library.map((photo) => ({ key: photo.title, items: [photo] })),
    ],
    onGroupHeaderClick: fn(),
    style: { inlineSize: "min(100%, 480px)", blockSize: 360 },
  },
  play: async ({ canvas, userEvent }) => {
    const saved = await canvas.findByRole("button", { name: "Saved" });
    const recent = canvas.getByRole("button", { name: "Recent" });
    const viewport = saved.closest<HTMLElement>(".metro-grid-view-viewport");
    if (!viewport) throw new Error("Expected a scrolling grid");
    await waitFor(() => expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth));
    await expect(saved.getBoundingClientRect().left - recent.getBoundingClientRect().right).toBeGreaterThanOrEqual(79);
    saved.focus({ preventScroll: true });
    viewport.scrollLeft = -viewport.scrollWidth;
    await waitFor(() => expect(canvas.getByRole("option", { name: "Meadow 3" })).toBeInTheDocument());
    await expect(saved).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(recent).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(canvas.getByRole("button", { name: "Coast 1" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(canvas.getByRole("option", { name: "Coast 1" })).toHaveFocus();
  },
};

export const EmptySections: Story = {
  args: {
    groups: [
      { key: "Saved", items: [] },
      { key: "Recent", items: [] },
    ],
    onGroupHeaderClick: fn(),
  },
  play: async ({ args, canvas, userEvent }) => {
    const saved = await canvas.findByRole("button", { name: "Saved" });
    saved.focus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect(canvas.getByRole("button", { name: "Recent" })).toHaveFocus();
    await expect(args.onGroupHeaderClick).toHaveBeenCalledWith(expect.objectContaining({ key: "Recent" }));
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
    canvas.getByRole("option", { name: "Coast 1" }).focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("Coast 1 moved to position 2 of 9."));
    await waitFor(() => expect(canvas.getAllByRole("option")[1]).toHaveTextContent("Coast 1"));
  },
};

export const ReorderRtl: Story = {
  globals: { locale: "ar" },
  render: () => <Reorderable />,
  play: async ({ canvas }) => {
    const source = await canvas.findByRole("option", { name: "Coast 1" });
    const target = await canvas.findByRole("option", { name: "Canyon 1" });
    const from = source.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    await expect(to.right).toBeLessThan(from.left);
    const pointer = { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true, buttons: 1 };
    const x = from.left + from.width / 2;
    const y = from.top + from.height / 2;
    source.dispatchEvent(new PointerEvent("pointerdown", { ...pointer, clientX: x, clientY: y }));
    window.dispatchEvent(new PointerEvent("pointermove", { ...pointer, clientX: x - 10, clientY: y }));
    const drop = { ...pointer, clientX: to.left + to.width / 2, clientY: to.top + to.height / 2 };
    window.dispatchEvent(new PointerEvent("pointermove", drop));
    await waitFor(() => expect(source).toHaveAttribute("data-dragging", "true"));
    window.dispatchEvent(new PointerEvent("pointerup", { ...drop, buttons: 0 }));
    await waitFor(() => expect(source).toHaveAttribute("aria-posinset", "5"));
    await expect(canvas.getByRole("status")).toHaveTextContent("Coast 1 moved to position 5 of 9.");
    await expect(source).toHaveFocus();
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
  args: {
    selectionMode: "multiple",
    cellWidth: 110,
    cellHeight: 110,
    renderItem: (photo) => <PhotoTile photo={photo} size={110} />,
  },
  parameters: { platform: "phone" },
  play: async ({ canvas, userEvent }) => {
    const first = await canvas.findByRole("option", { name: "Coast 1" });
    // Phone grids scroll vertically and fill rows along the inline axis.
    await waitFor(() => {
      const second = canvas.getByRole("option", { name: "Harbor 1" });
      expect(Math.round(second.getBoundingClientRect().top)).toBe(Math.round(first.getBoundingClientRect().top));
      const gap = second.getBoundingClientRect().left - first.getBoundingClientRect().right;
      const phoneUnit = Number(getComputedStyle(first).getPropertyValue("--metro-wp").trim().replace(/px$/u, ""));
      expect(gap).toBeCloseTo(9.5 * phoneUnit, 1);
    });
    await userEvent.click(first);
    await waitFor(() => expect(first).toHaveAttribute("aria-selected", "true"));
    await expect(first.querySelector(".metro-selection-check")).not.toBeNull();
  },
};

function AdaptiveGrid(): ReactElement {
  const [phone, setPhone] = useState(false);
  return (
    <MetroProvider platform={phone ? "phone" : "desktop"} style={{ inlineSize: "min(100%, 380px)" }}>
      <div className="sb-metro-stack">
        <button
          type="button"
          className="metro-button metro-target"
          style={{ justifySelf: "start" }}
          onClick={() => setPhone((previous) => !previous)}
        >
          Change layout
        </button>
        <GridView<Photo> {...base} selectionMode="multiple" />
      </div>
    </MetroProvider>
  );
}

export const ReflowKeepsSelection: Story = {
  render: () => <AdaptiveGrid />,
  play: async ({ canvas, userEvent }) => {
    const findTile = (): Promise<HTMLElement> => canvas.findByRole("option", { name: "Coast 1" });
    await userEvent.click(await findTile());
    await expect(await findTile()).toHaveAttribute("aria-selected", "true");
    const switchLayout = canvas.getByRole("button", { name: "Change layout" });
    await userEvent.click(switchLayout);
    await expect(await findTile()).toHaveAttribute("aria-selected", "true");
    await userEvent.click(switchLayout);
    await expect(await findTile()).toHaveAttribute("aria-selected", "true");

    (await findTile()).focus();
    await userEvent.keyboard("{End}");
    const last = (): Promise<HTMLElement> => canvas.findByRole("option", { name: "Meadow 3" });
    await expect(await last()).toHaveFocus();

    // A layout change can happen while the user is still focused on a virtualized item.
    switchLayout.click();
    await waitFor(async () => expect(await last()).toHaveFocus());
    const phoneTile = await last();
    const phoneViewport = phoneTile.closest<HTMLElement>(".metro-list-view-viewport");
    if (!phoneViewport) throw new Error("Expected the phone grid");
    await waitFor(() => expect(phoneViewport.scrollTop).toBeGreaterThan(0));

    switchLayout.click();
    await waitFor(async () => expect(await last()).toHaveFocus());
    const desktopTile = await last();
    const desktopViewport = desktopTile.closest<HTMLElement>(".metro-grid-view-viewport");
    if (!desktopViewport) throw new Error("Expected the desktop grid");
    await waitFor(() => expect(desktopViewport.scrollLeft).toBeGreaterThan(0));
  },
};

/** `pageInset`: the first column starts on the page's start guide, and the grid still pans to the window edge. */
export const PageInset: Story = {
  args: {
    selectionMode: "none",
    pageInset: true,
    style: { blockSize: 480, "--metro-page-start": "120px" } as MetroStyle,
  },
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>(".metro-grid-view");
    const first = canvasElement.querySelector<HTMLElement>("[role=option]");
    await waitFor(() => expect(first).not.toBeNull());
    const offset = (first?.getBoundingClientRect().left ?? 0) - (root?.getBoundingClientRect().left ?? 0);
    expect(Math.round(offset)).toBe(120);
  },
};

/** `getItemHref`: items are real links, so middle-click and Ctrl+click open them in a new tab. */
export const ItemLinks: Story = {
  args: {
    selectionMode: "none",
    getItemHref: (photo: Photo) => `#photo-${photo.id}`,
    onItemClick: fn(),
  },
  play: async ({ args, canvas, userEvent }) => {
    const first = await canvas.findByRole("option", { name: "Coast 1" });
    await expect(first.tagName).toBe("A");
    await expect(first).toHaveAttribute("href", "#photo-ph1");
    await userEvent.click(first);
    await expect(args.onItemClick).toHaveBeenCalledWith(library[0], "ph1");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(args.onItemClick).toHaveBeenLastCalledWith(library[1], "ph2");
  },
};
