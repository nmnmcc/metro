import { animateCollectionChange } from "@nmnmcc/metro-motion";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import type { ReactElement } from "react";
import { expect, fn, waitFor } from "storybook/test";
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
    <>
      <ListView<Person> {...base} {...props} selectedKeys={selected} onSelectionChange={setSelected} />
      <output className="metro-type--caption" data-testid="selection">
        {selected.join(",") || "none"}
      </output>
    </>
  );
}

const meta = {
  title: "Collections/ListView",
  component: Controlled,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A vertically scrolling, virtualized list. Selection modes `none`, `single`, `multiple` and `extended`; item click stays distinct from selection; cross-slide selects on desktop touch; Alt+arrow keys and drag reorder; groups get sticky headers.",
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
    await userEvent.click(options[1] as HTMLElement);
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
    await userEvent.click(options[0] as HTMLElement);
    await expect(args.onItemClick).toHaveBeenCalledWith(team[0], "p1");
    await expect(options[0]).toHaveAttribute("aria-selected", "false");
    // Enter opens; Space selects; arrows only move focus.
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(args.onItemClick).toHaveBeenLastCalledWith(team[1], "p2");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("none"));
    await userEvent.keyboard(" ");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p2"));
    // Right-click toggles selection (desktop).
    await userEvent.pointer({ keys: "[MouseRight]", target: options[3] as HTMLElement });
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p4"));
  },
};

export const MultipleSelection: Story = {
  args: { selectionMode: "multiple" },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("listbox")).toHaveAttribute("aria-multiselectable", "true");
    const options = canvas.getAllByRole("option");
    await userEvent.click(options[0] as HTMLElement);
    await userEvent.click(options[2] as HTMLElement);
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p1,p3"));
    await userEvent.click(options[0] as HTMLElement);
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p3"));
    await userEvent.keyboard("{Control>}a{/Control}");
    await waitFor(() =>
      expect(canvas.getByTestId("selection").textContent?.split(",")).toHaveLength(team.length),
    );
  },
};

export const ExtendedSelection: Story = {
  args: { selectionMode: "extended" },
  play: async ({ canvas, userEvent }) => {
    const options = canvas.getAllByRole("option");
    await userEvent.click(options[1] as HTMLElement);
    await userEvent.keyboard("{Shift>}");
    await userEvent.click(options[3] as HTMLElement);
    await userEvent.keyboard("{/Shift}");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p2,p3,p4"));
    await userEvent.keyboard("{Control>}");
    await userEvent.click(options[6] as HTMLElement);
    await userEvent.keyboard("{/Control}");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p2,p3,p4,p7"));
    // Shift+arrow extends from the anchor; a plain click selects one item.
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p7,p8"));
    await userEvent.click(canvas.getAllByRole("option")[0] as HTMLElement);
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
    const first = canvas.getAllByRole("option")[0] as HTMLElement;
    first.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent(`${team[0]?.name} moved to position 2 of 6.`));
    await waitFor(() => expect(canvas.getAllByRole("option")[1]).toHaveTextContent(team[0]?.name ?? ""));
    await expect(document.activeElement).toHaveTextContent(team[0]?.name ?? "");

    // Mouse drag: the item follows the pointer, neighbors make room, and the drop commits.
    const options = canvas.getAllByRole("option");
    const source = options[0] as HTMLElement;
    const target = options[2] as HTMLElement;
    const from = source.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const x = from.left + from.width / 2;
    const down = { pointerId: 7, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, bubbles: true };
    source.dispatchEvent(new PointerEvent("pointerdown", { ...down, clientX: x, clientY: from.top + 10 }));
    window.dispatchEvent(new PointerEvent("pointermove", { ...down, clientX: x, clientY: from.top + 30 }));
    window.dispatchEvent(new PointerEvent("pointermove", { ...down, clientX: x, clientY: to.top + to.height / 2 }));
    await waitFor(() => expect(source).toHaveAttribute("data-dragging", "true"));
    window.dispatchEvent(new PointerEvent("pointerup", { ...down, buttons: 0, clientX: x, clientY: to.top + to.height / 2 }));
    await waitFor(() => expect(canvas.getAllByRole("option")[2]).toHaveTextContent(team[1]?.name ?? ""));
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent(`${team[1]?.name} moved to position 3 of 6.`));
  },
};

function alphabetical(list: readonly Person[]): ItemGroup<Person>[] {
  const map = new Map<string, Person[]>();
  for (const person of [...list].sort((a, b) => a.name.localeCompare(b.name))) {
    const letter = person.name[0] ?? "#";
    map.set(letter, [...(map.get(letter) ?? []), person]);
  }
  return Array.from(map, ([key, items]) => ({ key, items }));
}

export const GroupedWithStickyHeaders: Story = {
  args: { groups: alphabetical(people(60)), selectionMode: "none", onItemClick: fn() },
  play: async ({ canvas }) => {
    const groups = canvas.getAllByRole("group");
    await expect(groups[0]).toHaveAccessibleName("A");
    const viewport = canvas.getByRole("listbox").closest(".metro-list-view-viewport") as HTMLElement;
    viewport.scrollTop = 900;
    viewport.dispatchEvent(new Event("scroll"));
    await waitFor(() => {
      const sticky = viewport.querySelector(".metro-list-view-sticky");
      expect(sticky?.textContent).not.toBe("");
      expect(sticky?.textContent).not.toBe("A");
    });
  },
};

export const Virtualized: Story = {
  args: { items: people(10000), "aria-label": "Directory" },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getAllByRole("option").length).toBeLessThan(60);
    await expect(canvas.getAllByRole("option")[0]).toHaveAttribute("aria-setsize", "10000");
    await userEvent.click(canvas.getAllByRole("option")[0] as HTMLElement);
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(document.activeElement).toHaveAttribute("aria-posinset", "10000"));
    await waitFor(() => expect(canvas.getByTestId("selection")).toHaveTextContent("p10000"));
    await userEvent.keyboard("{PageUp}");
    await waitFor(() => expect(Number(document.activeElement?.getAttribute("aria-posinset"))).toBeLessThan(10000));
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
    const viewport = canvas.getByRole("listbox").closest(".metro-list-view-viewport") as HTMLElement;
    viewport.scrollTop = viewport.scrollHeight;
    viewport.dispatchEvent(new Event("scroll"));
    await waitFor(() => expect(canvas.getAllByRole("option").at(-1)).toHaveAttribute("aria-setsize", "60"));
  },
};

export const CrossSlide: Story = {
  args: { onItemClick: fn(), selectionMode: "multiple" },
  play: async ({ args, canvas }) => {
    const item = canvas.getAllByRole("option")[1] as HTMLElement;
    const rect = item.getBoundingClientRect();
    const touch = { pointerId: 11, pointerType: "touch", isPrimary: true, bubbles: true };
    const y = rect.top + rect.height / 2;
    item.dispatchEvent(new PointerEvent("pointerdown", { ...touch, clientX: rect.left + 40, clientY: y }));
    item.dispatchEvent(new PointerEvent("pointermove", { ...touch, clientX: rect.left + 52, clientY: y + 1 }));
    await waitFor(() => expect(item).toHaveAttribute("data-cross-slide", "selecting"));
    item.dispatchEvent(new PointerEvent("pointermove", { ...touch, clientX: rect.left + 70, clientY: y + 1 }));
    await waitFor(() => expect(item).toHaveAttribute("data-cross-slide", "speed-bump"));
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
    <div style={{ display: "grid", gap: 12, blockSize: 560, gridTemplateRows: "auto 1fr" }}>
      <div style={{ display: "flex", gap: 12 }}>
        <button type="button" className="metro-button" onClick={() => setSelecting(true)}>
          Select
        </button>
        <button
          type="button"
          className="metro-button"
          onClick={() => setSelected(selected.length === team.length ? [] : team.map((person) => person.id))}
        >
          {selected.length === team.length ? "Clear selection" : "Select all"}
        </button>
      </div>
      <ListView<Person>
        {...base}
        aria-label="Inbox"
        style={{ minBlockSize: 0 }}
        selectionMode="multiple"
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
    const root = canvas.getByRole("listbox").closest(".metro-list-view") as HTMLElement;
    await expect(root).not.toHaveAttribute("data-selecting");
    // Tapping the start edge of an item enters selection mode with that item selected.
    const item = canvas.getAllByRole("option")[2] as HTMLElement;
    const edge = item.querySelector(".metro-selection-edge") as HTMLElement;
    await userEvent.click(edge);
    await waitFor(() => expect(root).toHaveAttribute("data-selecting", "true"));
    await expect(item).toHaveAttribute("aria-selected", "true");
    // While selecting, a tap toggles; emptying the selection leaves the mode.
    await userEvent.click(canvas.getAllByRole("option")[4] as HTMLElement);
    await expect(canvas.getAllByRole("option", { selected: true })).toHaveLength(2);
    await userEvent.click(canvas.getAllByRole("option")[4] as HTMLElement);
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

function Removing(): ReactElement {
  const [items, setItems] = useState(team.slice(0, 5));
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <button
        type="button"
        className="metro-button"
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
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Remove first" }));
    await waitFor(() => expect(canvas.getAllByRole("option")).toHaveLength(4));
  },
};
