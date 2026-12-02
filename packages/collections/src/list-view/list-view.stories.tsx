import { animateCollectionChange } from "@nmnmcc/metro-motion";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import type { ReactElement } from "react";
import { expect, fireEvent, fn, waitFor } from "storybook/test";

import type { ItemGroup } from "../shared/types.js";
import { ListView } from "./list-view.js";
import type { ListViewProps } from "./list-view.js";

interface Person {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly hue: number;
}

const firstNames = ["Ana", "Ben", "Chiara", "Dmitri", "Elif", "Farah", "Goran", "Hana", "Ivo", "Jun", "Kalani", "Lea"];
const lastNames = ["Okafor", "Lindqvist", "Moreau", "Tanaka", "Silva", "Novak", "Haddad", "Kowalski", "Reyes"];
const roles = ["Photographer", "Editor", "Producer", "Designer", "Writer", "Engineer"];

function people(count: number): Person[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    name: `${firstNames[index % firstNames.length]} ${lastNames[(index * 7) % lastNames.length]}`,
    role: roles[(index * 5) % roles.length] ?? "Editor",
    hue: (index * 47) % 360,
  }));
}

const team = people(12);

function PersonRow({ person }: { person: Person }): ReactElement {
  return (
    <div style={{ display: "flex", gap: "var(--metro-block-gap)", alignItems: "center" }}>
      <span
        aria-hidden="true"
        style={{ inlineSize: 40, blockSize: 40, flex: "none", background: `oklch(0.55 0.12 ${person.hue})` }}
      />
      <span style={{ display: "grid" }}>
        <span className="metro-type--body">{person.name}</span>
        <span className="metro-type--caption metro-muted">{person.role}</span>
      </span>
    </div>
  );
}

const base: ListViewProps<Person> = {
  "aria-label": "Team",
  items: team,
  getKey: (person) => person.id,
  getLabel: (person) => person.name,
  renderItem: (person) => <PersonRow person={person} />,
  style: { blockSize: 420, maxInlineSize: 420 },
};

function Controlled(props: Partial<ListViewProps<Person>>): ReactElement {
  const [selected, setSelected] = useState<readonly string[]>(props.defaultSelectedKeys ?? []);
  return (
    <div className="sb-metro-stack">
      <ListView<Person> {...base} {...props} selectedKeys={selected} onSelectionChange={setSelected} />
      <output className="metro-type--caption" data-testid="selection">
        {selected.join(",") || "none"}
      </output>
    </div>
  );
}

/** The option at `index`; the story fails when it is missing. */
function optionAt(options: readonly HTMLElement[], index: number): HTMLElement {
  const option = options.at(index);
  if (!option) throw new Error(`Expected option ${index + 1}`);
  return option;
}

/** The nearest ancestor matching `selector`; the story fails when there is none. */
function closestElement(element: Element, selector: string): HTMLElement {
  const found = element.closest<HTMLElement>(selector);
  if (!found) throw new Error(`Expected an ancestor matching ${selector}`);
  return found;
}

const meta = {
  title: "Collections/ListView",
  component: Controlled,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "The list scrolls down and renders rows near the view. It supports `none`, `single`, `multiple`, and `extended` selection. Opening an item and selecting it use separate actions. Use Cross-slide to select with desktop touch. Drag or use Alt+arrow keys to move items. Group headings stay in view as you scroll.",
      },
    },
  },
} satisfies Meta<typeof Controlled>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SingleSelection: Story = {
  play: async ({ canvas, userEvent }) => {
    const listbox = canvas.getByRole("listbox", { name: "Team" });
    await expect(listbox).not.toHaveAttribute("aria-multiselectable");
    const options = canvas.getAllByRole("option");
    await userEvent.click(optionAt(options, 1));
    await expect(options[1]).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p2"));
    // Selection follows focus with the arrow keys.
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p3"));
    await expect(document.activeElement).toBe(canvas.getAllByRole("option")[2]);
    // Ctrl+arrow moves focus only; Space selects the focused item.
    await userEvent.keyboard("{Control>}{ArrowDown}{/Control}");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p3"));
    await userEvent.keyboard(" ");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p4"));
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p1"));
  },
};

export const ItemClick: Story = {
  args: { onItemClick: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const options = canvas.getAllByRole("option");
    // A click opens the item without selecting it.
    await userEvent.click(optionAt(options, 0));
    await expect(args.onItemClick).toHaveBeenCalledWith(team[0], "p1");
    await expect(options[0]).toHaveAttribute("aria-selected", "false");
    // Enter opens; Space selects; arrows only move focus.
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(args.onItemClick).toHaveBeenLastCalledWith(team[1], "p2");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("none"));
    await userEvent.keyboard(" ");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p2"));
    // Right-click toggles selection (desktop).
    await userEvent.pointer({ keys: "[MouseRight]", target: optionAt(options, 3) });
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p4"));
  },
};

export const MixedLinkItems: Story = {
  args: { getItemHref: (person) => (person.id === "p1" ? "#team" : undefined) },
  play: async ({ canvas, userEvent }) => {
    const options = canvas.getAllByRole("option");
    await expect(options[0]).toHaveAttribute("href", "#team");
    await userEvent.click(optionAt(options, 1));
    await expect(options[1]).toHaveAttribute("aria-selected", "true");
    optionAt(options, 2).focus();
    await userEvent.keyboard("{Enter}");
    await expect(options[2]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}");
    await expect(options[3]).toHaveAttribute("aria-selected", "true");
  },
};

export const MultipleSelection: Story = {
  args: { selectionMode: "multiple" },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("listbox")).toHaveAttribute("aria-multiselectable", "true");
    const options = canvas.getAllByRole("option");
    await userEvent.click(optionAt(options, 0));
    await userEvent.click(optionAt(options, 2));
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p1,p3"));
    await userEvent.click(optionAt(options, 0));
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p3"));
    await userEvent.keyboard("{Control>}a{/Control}");
    await waitFor(() => expect(canvas.getByTestId("selection").textContent.split(",")).toHaveLength(team.length));
  },
};

export const ExtendedSelection: Story = {
  args: { selectionMode: "extended" },
  play: async ({ canvas, userEvent }) => {
    const options = canvas.getAllByRole("option");
    await userEvent.click(optionAt(options, 1));
    await userEvent.keyboard("{Shift>}");
    await userEvent.click(optionAt(options, 3));
    await userEvent.keyboard("{/Shift}");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p2,p3,p4"));
    await userEvent.keyboard("{Control>}");
    await userEvent.click(optionAt(options, 6));
    await userEvent.keyboard("{/Control}");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p2,p3,p4,p7"));
    // Shift+arrow extends from the anchor; a plain click selects one item.
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p7,p8"));
    await userEvent.click(optionAt(canvas.getAllByRole("option"), 0));
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p1"));
  },
};

function Reorderable(): ReactElement {
  const [items, setItems] = useState(team.slice(0, 6));
  return (
    <ListView<Person>
      {...base}
      aria-label="Playlist order"
      items={items}
      selectionMode="single"
      reorderable
      onReorder={({ items: next }) => setItems(next)}
    />
  );
}

export const Reorder: Story = {
  render: () => <Reorderable />,
  play: async ({ canvas, userEvent }) => {
    const first = optionAt(canvas.getAllByRole("option"), 0);
    first.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await waitFor(() =>
      expect(canvas.getByRole("status")).toHaveTextContent(`${team[0]?.name} moved to position 2 of 6.`),
    );
    await waitFor(() => expect(canvas.getAllByRole("option")[1]).toHaveTextContent(team[0]?.name ?? ""));
    await expect(document.activeElement).toHaveTextContent(team[0]?.name ?? "");

    // Mouse drag: the item follows the pointer, neighbors make room, and the drop commits.
    const options = canvas.getAllByRole("option");
    const source = optionAt(options, 0);
    const target = optionAt(options, 2);
    const from = source.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const x = from.left + from.width / 2;
    const down = { pointerId: 7, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, bubbles: true };
    source.dispatchEvent(new PointerEvent("pointerdown", { ...down, clientX: x, clientY: from.top + 10 }));
    window.dispatchEvent(new PointerEvent("pointermove", { ...down, clientX: x, clientY: from.top + 30 }));
    window.dispatchEvent(new PointerEvent("pointermove", { ...down, clientX: x, clientY: to.top + to.height / 2 }));
    await waitFor(() => expect(source).toHaveAttribute("data-dragging", "true"));
    window.dispatchEvent(
      new PointerEvent("pointerup", { ...down, buttons: 0, clientX: x, clientY: to.top + to.height / 2 }),
    );
    await waitFor(() => expect(canvas.getAllByRole("option")[2]).toHaveTextContent(team[1]?.name ?? ""));
    await waitFor(() =>
      expect(canvas.getByRole("status")).toHaveTextContent(`${team[1]?.name} moved to position 3 of 6.`),
    );
  },
};

function ChangingReorder({ onReorder }: Pick<ListViewProps<Person>, "onReorder">): ReactElement {
  const [items, setItems] = useState(team);
  return (
    <div className="sb-metro-stack">
      <button type="button" className="metro-button" onClick={() => setItems((current) => current.slice(1))}>
        Remove first
      </button>
      <ListView<Person> {...base} items={items} reorderable onReorder={onReorder} />
    </div>
  );
}

export const ReorderWhileItemsChange: Story = {
  args: { onReorder: fn() },
  render: (args) => <ChangingReorder onReorder={args.onReorder} />,
  play: async ({ args, canvas }) => {
    const source = optionAt(canvas.getAllByRole("option"), 1);
    const rect = source.getBoundingClientRect();
    const pointer = {
      pointerId: 7,
      pointerType: "mouse",
      isPrimary: true,
      button: 0,
      buttons: 1,
      clientX: rect.left + rect.width / 2,
    };
    fireEvent.pointerDown(source, { ...pointer, clientY: rect.top + 10 });
    fireEvent.pointerMove(window, { ...pointer, clientY: rect.top + 40 });
    await expect(source).toHaveAttribute("data-dragging", "true");
    fireEvent.click(canvas.getByRole("button", { name: "Remove first" }));
    await waitFor(() => expect(source).not.toHaveAttribute("data-dragging"));
    fireEvent.pointerUp(window, { ...pointer, buttons: 0, clientY: rect.top + 70 });
    await expect(args.onReorder).not.toHaveBeenCalled();
  },
};

export const CanceledReorder: Story = {
  render: () => <Reorderable />,
  play: async ({ canvas }) => {
    const options = canvas.getAllByRole("option");
    const source = optionAt(options, 0);
    const target = optionAt(options, 2);
    const from = source.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const x = from.left + from.width / 2;
    const y = to.top + to.height / 2;
    const pointer = { pointerId: 7, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, bubbles: true };
    source.dispatchEvent(new PointerEvent("pointerdown", { ...pointer, clientX: x, clientY: from.top + 10 }));
    window.dispatchEvent(new PointerEvent("pointermove", { ...pointer, clientX: x, clientY: from.top + 30 }));
    window.dispatchEvent(new PointerEvent("pointermove", { ...pointer, clientX: x, clientY: y }));
    await waitFor(() => expect(source).toHaveAttribute("data-dragging", "true"));
    await expect(target.style.getPropertyValue("--metro-collection-shift")).not.toBe("0px 0px");

    const outside = { ...pointer, clientX: from.right + 30, clientY: y };
    window.dispatchEvent(new PointerEvent("pointermove", outside));
    await waitFor(() => expect(target.style.getPropertyValue("--metro-collection-shift")).toBe("0px 0px"));
    window.dispatchEvent(new PointerEvent("pointermove", { ...pointer, clientX: x, clientY: y }));
    await waitFor(() => expect(target.style.getPropertyValue("--metro-collection-shift")).not.toBe("0px 0px"));
    // A release can report a new position before another pointermove is delivered.
    window.dispatchEvent(new PointerEvent("pointerup", { ...outside, buttons: 0 }));
    await waitFor(() =>
      expect(canvas.getByRole("status")).toHaveTextContent(`${team[0]?.name} returned to its position.`),
    );
    await expect(canvas.getAllByRole("option")[0]).toBe(source);
    await expect(source).toHaveFocus();
    await expect(source).not.toHaveAttribute("data-dragging");
  },
};

/** A drag inherits the visible position of an animated row, then settles from the release point. */
export const InterruptedReorder: Story = {
  render: () => <Reorderable />,
  play: async ({ canvas }) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const options = canvas.getAllByRole("option");
    const source = options.at(0);
    const target = options.at(3);
    if (!source || !target) throw new Error("Expected reorderable rows");
    source.focus();
    fireEvent.keyDown(source, { key: "ArrowDown", altKey: true });
    const moving = source.getAnimations().at(0);
    if (!moving) throw new Error("Expected the keyboard reorder animation");
    moving.pause();
    moving.currentTime = 30;

    const start = source.getBoundingClientRect();
    const destination = target.getBoundingClientRect();
    const clientX = start.left + start.width / 2;
    const initialY = start.top + start.height / 2;
    const releaseY = destination.top + destination.height / 2;
    const pointer = { pointerId: 7, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, clientX };
    fireEvent.pointerDown(source, { ...pointer, clientY: initialY });
    fireEvent.pointerMove(window, { ...pointer, clientY: initialY + 12 });
    await expect(source).toHaveAttribute("data-dragging", "true");
    await expect(moving.playState).toBe("idle");
    await expect(source.getBoundingClientRect().top).toBeCloseTo(start.top + 12, 0);

    fireEvent.pointerUp(window, { ...pointer, buttons: 0, clientY: releaseY });
    const settled = source.getAnimations().at(0);
    if (settled) {
      settled.pause();
      settled.currentTime = 0;
    }
    await expect(source.getBoundingClientRect().top).toBeCloseTo(start.top + releaseY - initialY, 0);
    await expect(canvas.getAllByRole("option")[3]).toBe(source);
    settled?.finish();
  },
};

function alphabetical(list: readonly Person[]): ItemGroup<Person>[] {
  return Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", (letter) => ({
    key: letter,
    items: list.filter((person) => person.name.startsWith(letter)),
  })).filter((group) => group.items.length > 0);
}

export const GroupedWithStickyHeaders: Story = {
  args: { groups: alphabetical(people(60)), selectionMode: "none", onItemClick: fn() },
  play: async ({ canvas, userEvent }) => {
    const groups = canvas.getAllByRole("group");
    await expect(groups[0]).toHaveAccessibleName("A");
    // Headers sit beside their items, so each item names its group for SemanticZoom.
    const [first] = canvas.getAllByRole("option");
    await expect(first).toHaveAttribute("data-metro-group-anchor", "A");
    const viewport = closestElement(canvas.getByRole("listbox"), ".metro-list-view-viewport");
    const headers = Array.from(viewport.querySelectorAll<HTMLElement>(".metro-list-view-header"));
    const firstHeader = headers.at(0);
    const nextHeader = headers.at(1);
    if (!firstHeader || !nextHeader) throw new Error("Expected two group headers");
    const options = canvas.getAllByRole("option");
    const second = optionAt(options, 1);
    viewport.scrollTop = second.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
    viewport.dispatchEvent(new Event("scroll"));
    optionAt(options, 2).focus({ preventScroll: true });
    await userEvent.keyboard("{ArrowUp}");
    await expect(second).toHaveFocus();
    await waitFor(() =>
      expect(second.getBoundingClientRect().top + 1).toBeGreaterThanOrEqual(firstHeader.getBoundingClientRect().bottom),
    );

    viewport.scrollTop += nextHeader.getBoundingClientRect().top - viewport.getBoundingClientRect().top - 4;
    await waitFor(() =>
      expect(firstHeader.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        nextHeader.getBoundingClientRect().top + 1,
      ),
    );
    viewport.scrollTop = 900;
    viewport.dispatchEvent(new Event("scroll"));
    await waitFor(() => {
      const sticky = viewport.querySelector(".metro-list-view-sticky");
      expect(sticky?.textContent).not.toBe("");
      expect(sticky?.textContent).not.toBe("A");
    });
    const later = canvas.getAllByRole("option").find((option) => !option.textContent.startsWith("A"));
    await expect(later).toHaveAttribute("data-metro-group-anchor", later?.textContent.charAt(0));
  },
};

export const Virtualized: Story = {
  args: { items: people(10000), "aria-label": "Directory" },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getAllByRole("option").length).toBeLessThan(60);
    await expect(canvas.getAllByRole("option")[0]).toHaveAttribute("aria-setsize", "10000");
    await userEvent.click(optionAt(canvas.getAllByRole("option"), 0));
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(document.activeElement).toHaveAttribute("aria-posinset", "10000"));
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p10000"));
    await userEvent.keyboard("{PageUp}");
    await waitFor(() => expect(Number(document.activeElement?.getAttribute("aria-posinset"))).toBeLessThan(10000));
  },
};

function ForwardedRef(): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const [received, setReceived] = useState(false);
  return (
    <div className="sb-metro-stack">
      <button
        type="button"
        className="metro-button metro-target"
        style={{ justifySelf: "start" }}
        onClick={() => setReceived(ref.current?.matches(".metro-list-view") ?? false)}
      >
        Inspect list
      </button>
      <p style={{ margin: 0 }}>{received ? "List connected" : "List unchecked"}</p>
      <ListView<Person> {...base} ref={ref} />
    </div>
  );
}

export const ConsumerRef: Story = {
  render: () => <ForwardedRef />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Inspect list" }));
    await expect(canvas.getByText("List connected")).toBeInTheDocument();
    const options = canvas.getAllByRole("option");
    const first = optionAt(options, 0);
    const second = optionAt(options, 1);
    await userEvent.click(first);
    await userEvent.keyboard("{ArrowDown}");
    await expect(second).toHaveFocus();
    await expect(second).toHaveAttribute("aria-selected", "true");
  },
};

function Loading(): ReactElement {
  const [items, setItems] = useState(() => people(30));
  const ref = useRef<HTMLDivElement>(null);
  return (
    <ListView<Person>
      {...base}
      ref={ref}
      aria-label="Feed"
      items={items}
      hasMoreItems={items.length < 90}
      onLoadMoreItems={() => setItems((current) => [...current, ...people(current.length + 30).slice(current.length)])}
    />
  );
}

export const IncrementalLoading: Story = {
  render: () => <Loading />,
  play: async ({ canvas }) => {
    const viewport = closestElement(canvas.getByRole("listbox"), ".metro-list-view-viewport");
    viewport.scrollTop = viewport.scrollHeight;
    viewport.dispatchEvent(new Event("scroll"));
    await waitFor(() => expect(canvas.getAllByRole("option").at(-1)).toHaveAttribute("aria-setsize", "60"));
  },
};

export const IncrementalLoadingOnResize: Story = {
  args: { items: team.slice(0, 4), hasMoreItems: true, onLoadMoreItems: fn() },
  render: (args) => <Controlled {...args} style={{ blockSize: 100, maxInlineSize: 420 }} />,
  play: async ({ args, canvas }) => {
    await expect(args.onLoadMoreItems).not.toHaveBeenCalled();
    const viewport = closestElement(canvas.getByRole("listbox"), ".metro-list-view");
    viewport.style.blockSize = "400px";
    await waitFor(() => expect(args.onLoadMoreItems).toHaveBeenCalledTimes(1));
  },
};

export const CrossSlide: Story = {
  args: { onItemClick: fn(), onReorder: fn(), reorderable: true, selectionMode: "multiple" },
  play: async ({ args, canvas }) => {
    const item = optionAt(canvas.getAllByRole("option"), 1);
    await expect(getComputedStyle(item).touchAction).toContain("pan-y");
    const rect = item.getBoundingClientRect();
    const touch = { pointerId: 11, pointerType: "touch", isPrimary: true, bubbles: true };
    const y = rect.top + rect.height / 2;
    item.dispatchEvent(new PointerEvent("pointerdown", { ...touch, clientX: rect.left + 40, clientY: y }));
    item.dispatchEvent(new PointerEvent("pointermove", { ...touch, clientX: rect.left + 52, clientY: y + 1 }));
    await waitFor(() => expect(item).toHaveAttribute("data-cross-slide", "selecting"));
    item.dispatchEvent(new PointerEvent("pointermove", { ...touch, clientX: rect.left + 70, clientY: y + 1 }));
    await waitFor(() => expect(item).toHaveAttribute("data-cross-slide", "speed-bump"));
    item.dispatchEvent(new PointerEvent("pointermove", { ...touch, clientX: rect.left + 100, clientY: y + 70 }));
    await waitFor(() => expect(item).not.toHaveAttribute("data-cross-slide"));
    await expect(item).not.toHaveAttribute("data-dragging");
    item.dispatchEvent(new PointerEvent("pointerup", { ...touch, clientX: rect.left + 70, clientY: y + 1 }));
    item.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p2"));
    await expect(args.onItemClick).not.toHaveBeenCalled();
  },
};

function Multiselect(): ReactElement {
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [selecting, setSelecting] = useState(false);
  const open = fn();
  return (
    <div className="sb-metro-stack" style={{ blockSize: 560, gridTemplateRows: "auto 1fr" }}>
      <div className="sb-metro-actions">
        <button type="button" className="metro-button metro-target" onClick={() => setSelecting(true)}>
          Select
        </button>
        <button
          type="button"
          className="metro-button metro-target"
          onClick={() => setSelected(selected.length === team.length ? [] : team.map((person) => person.id))}
        >
          {selected.length === team.length ? "Clear selection" : "Select all"}
        </button>
      </div>
      <ListView<Person>
        {...base}
        aria-label="Inbox"
        style={{ minBlockSize: 0 }}
        selectionMode="extended"
        selectionEntry="edge"
        selecting={selecting}
        onSelectingChange={setSelecting}
        selectedKeys={selected}
        onSelectionChange={setSelected}
        onItemClick={open}
      />
    </div>
  );
}

export const PhoneMultiselect: Story = {
  render: () => <Multiselect />,
  parameters: { platform: "phone" },
  play: async ({ canvas, userEvent }) => {
    const root = closestElement(canvas.getByRole("listbox"), ".metro-list-view");
    await expect(root).not.toHaveAttribute("data-selecting");
    // Tapping the start edge of an item enters selection mode with that item selected.
    const item = optionAt(canvas.getAllByRole("option"), 2);
    const edge = item.querySelector<HTMLElement>(".metro-selection-edge");
    if (!edge) throw new Error("Expected the selection edge");
    await userEvent.click(edge);
    await waitFor(() => expect(root).toHaveAttribute("data-selecting", "true"));
    await expect(item).toHaveAttribute("aria-selected", "true");
    // While selecting, a tap toggles; emptying the selection leaves the mode.
    await userEvent.click(optionAt(canvas.getAllByRole("option"), 4));
    await expect(canvas.getAllByRole("option", { selected: true })).toHaveLength(2);
    await userEvent.click(optionAt(canvas.getAllByRole("option"), 4));
    await userEvent.click(item);
    await waitFor(() => expect(root).not.toHaveAttribute("data-selecting"));
    // Keyboard entry: Space selects; Escape leaves and clears.
    item.focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(root).toHaveAttribute("data-selecting", "true"));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryAllByRole("option", { selected: true })).toHaveLength(0));
    // Select all from a command.
    await userEvent.click(canvas.getByRole("button", { name: "Select all" }));
    await waitFor(() => expect(canvas.getAllByRole("option", { selected: true }).length).toBeGreaterThan(3));
    await expect(root).toHaveAttribute("data-selecting", "true");
  },
};

export const PhoneSingle: Story = {
  args: { defaultSelectedKeys: ["p2"] },
  parameters: { platform: "phone" },
};

export const PhonePreselection: Story = {
  args: { selectionMode: "extended", selectionEntry: "edge", defaultSelectedKeys: ["p2"] },
  parameters: { platform: "phone" },
  play: async ({ canvas, userEvent }) => {
    const root = closestElement(canvas.getByRole("listbox"), ".metro-list-view");
    await expect(root).toHaveAttribute("data-selecting", "true");
    await userEvent.click(canvas.getByRole("option", { selected: true }));
    await expect(root).not.toHaveAttribute("data-selecting");
    await expect(canvas.queryAllByRole("option", { selected: true })).toHaveLength(0);
  },
};

function Removing(): ReactElement {
  const [items, setItems] = useState(team.slice(0, 5));
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="sb-metro-stack">
      <button
        type="button"
        className="metro-button metro-target"
        style={{ justifySelf: "start" }}
        onClick={() => animateCollectionChange(ref.current, () => setItems((list) => list.slice(1)))}
      >
        Remove first
      </button>
      <ListView<Person> {...base} ref={ref} aria-label="Queue" items={items} style={{ blockSize: 360 }} />
    </div>
  );
}

export const AddRemoveMotion: Story = {
  render: () => <Removing />,
  play: async ({ canvas }) => {
    const first = canvas.getAllByRole("option").at(0);
    const key = first?.dataset["metroMotionItem"];
    const provider = first?.closest(".metro-provider");
    fireEvent.click(canvas.getByRole("button", { name: "Remove first" }));
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const snapshot = provider?.querySelector<HTMLElement>(
        `[data-metro-motion-item="${key}"][inert][aria-hidden="true"]`,
      );
      if (!snapshot) throw new Error("Expected the removed row's exit snapshot");
      for (const animation of snapshot.getAnimations()) animation.finish();
      expect(getComputedStyle(snapshot).opacity).toBe("0");
      await waitFor(() => expect(snapshot).not.toBeInTheDocument());
    }
    await waitFor(() => expect(canvas.getAllByRole("option")).toHaveLength(4));
  },
};
