import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { expect, fn, waitFor, within } from "storybook/test";

import type { ItemGroup } from "../shared/types.js";
import { GroupedList } from "./grouped-list.js";
import type { GroupedListProps } from "./grouped-list.js";

interface Contact {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
}

const names = [
  "Aaliyah Brooks",
  "Adam Fischer",
  "Aiko Mori",
  "Amara Nwosu",
  "Anton Petrov",
  "Beatriz Costa",
  "Bilal Rahman",
  "Bruno Keller",
  "Camille Laurent",
  "Carlos Mendes",
  "Chen Wei",
  "Clara Jensen",
  "Dalia Haddad",
  "Daniel Novak",
  "Diego Herrera",
  "Elena Rossi",
  "Emeka Obi",
  "Erik Lund",
  "Fatima Zahra",
  "Felix Wagner",
  "Freya Holm",
  "Gabriel Silva",
  "Grace Kim",
  "Hana Sato",
  "Hugo Martin",
  "Ibrahim Diallo",
  "Ines Duarte",
  "Isaac Levi",
  "Jakub Nowak",
  "Jana Horák",
  "Julia Berg",
  "Kai Andersen",
  "Kemal Aydın",
  "Lara Weiss",
  "Leo Moreau",
  "Lucía Romero",
  "Maya Patel",
  "Mei Lin",
  "Mateo Ruiz",
  "Nadia Karim",
  "Nico Bauer",
  "Noah Cohen",
  "Olga Ivanova",
  "Omar Farouk",
  "Paula Nieminen",
  "Pedro Alves",
  "Rafael Souza",
  "Rania Saleh",
  "Rosa Bianchi",
  "Sara Lindgren",
  "Sofia Marino",
  "Sven Olsen",
  "Tariq Aziz",
  "Tomás Vega",
  "Uma Reddy",
  "Valentina Greco",
  "Victor Hugo",
  "Wen Zhao",
  "Willem de Vries",
  "Yara Haddad",
  "Yusuf Kaya",
];

const contacts: Contact[] = names.map((name, index) => ({
  id: `c${index + 1}`,
  name,
  detail: index % 3 === 0 ? "mobile" : index % 3 === 1 ? "work" : "home",
}));

function alphabet(list: readonly Contact[]): ItemGroup<Contact>[] {
  return Array.from("#abcdefghijklmnopqrstuvwxyz").map((letter) => ({
    key: letter,
    items: list.filter((contact) =>
      letter === "#" ? !/^[a-z]/iu.test(contact.name) : contact.name.toLowerCase().startsWith(letter),
    ),
  }));
}

function ContactRow({ contact }: { contact: Contact }): ReactElement {
  return (
    <div style={{ paddingBlock: "calc(4 * var(--metro-wp))", paddingInlineStart: "calc(12 * var(--metro-wp))" }}>
      <div className="metro-type--subtitle">{contact.name}</div>
      <div className="metro-type--caption metro-muted">{contact.detail}</div>
    </div>
  );
}

const base: GroupedListProps<Contact> = {
  "aria-label": "People",
  groups: alphabet(contacts),
  getKey: (contact) => contact.id,
  getLabel: (contact) => contact.name,
  renderItem: (contact) => <ContactRow contact={contact} />,
  onItemClick: fn(),
  style: { blockSize: 600 },
};

const meta = {
  title: "Collections/GroupedList",
  component: GroupedList<Contact>,
  args: base,
  parameters: {
    platform: "phone",
    docs: {
      description: {
        component:
          "The current group heading stays in view as the list scrolls. Tap a heading to show all groups in the jump list. Empty groups are dim. Choose a group to bring it to the top.",
      },
    },
  },
} satisfies Meta<typeof GroupedList<Contact>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const People: Story = {
  play: async ({ args, canvas, userEvent, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const header = await canvas.findByRole("button", { name: "#, show all groups" });
    // Group headers are accent squares; the list is grouped for assistive technology.
    await waitFor(() => expect(canvas.getAllByRole("group")[0]).toHaveAccessibleName("a"));
    const firstOption = canvas.getAllByRole("option").at(0);
    if (!firstOption) throw new Error("Expected a contact");
    await userEvent.click(firstOption);
    await expect(args.onItemClick).toHaveBeenCalledWith(contacts[0], "c1");

    await userEvent.click(header);
    const dialog = await page.findByRole("dialog", { name: "Jump to a group" });
    await expect(dialog).toHaveAttribute("open");
    const tiles = within(dialog).getAllByRole("button", { name: /^.$/u });
    await expect(tiles).toHaveLength(27);
    // Empty groups are dimmed and unavailable.
    await expect(within(dialog).getByRole("button", { name: "q" })).toBeDisabled();
    await expect(within(dialog).getByRole("button", { name: "x" })).toBeDisabled();
    await userEvent.click(within(dialog).getByRole("button", { name: "s" }));
    await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
    // The chosen group comes to the top and its first item takes focus.
    await waitFor(() => expect(document.activeElement).toHaveTextContent("Sara Lindgren"));
    await waitFor(() =>
      expect(canvasElement.querySelector(".metro-grouped-list-header[data-sticky]")?.textContent).toBe("s"),
    );
  },
};

export const KeyboardJumpList: Story = {
  play: async ({ canvas, userEvent, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const header = await canvas.findByRole("button", { name: "a, show all groups" });
    await userEvent.keyboard("{Tab}");
    header.focus();
    await expect(getComputedStyle(header).outlineOffset).toBe("-4px");
    await userEvent.keyboard("{Enter}");
    const dialog = await page.findByRole("dialog", { name: "Jump to a group" });
    // Focus starts on the tile of the group whose header opened the list.
    const start = within(dialog).getByRole("button", { name: /^a$/u });
    await waitFor(() => expect(start).toHaveFocus());
    const reservedKey = new KeyboardEvent("keydown", {
      key: "PageDown",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    await expect(start.dispatchEvent(reservedKey)).toBe(true);
    await expect(start).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    // The disabled '#' tile still occupies the first lane of the first row.
    const tile = within(dialog).getByRole("button", { name: /^d$/u });
    await expect(tile).toHaveFocus();
    await expect(getComputedStyle(tile).outlineOffset).toBe("-4px");
    await userEvent.keyboard("{End}{Tab}");
    const dismiss = within(dialog).getByRole("button", { name: "Close jump list" });
    await expect(dismiss).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(within(dialog).getByRole("button", { name: /^y$/u })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(header));
  },
};

export const PinnedGroupHeader: Story = {
  args: { groupMessages: { dismissJumpList: "Return to contacts" } },
  play: async ({ canvas, userEvent, canvasElement }) => {
    const button = await canvas.findByRole("button", { name: "a, show all groups" });
    const row = button.closest(".metro-grouped-list-header");
    const viewport = canvasElement.querySelector<HTMLElement>(".metro-grouped-list-viewport");
    if (!viewport || !row) throw new Error("Grouped list viewport or header is missing");
    viewport.scrollTop += row.getBoundingClientRect().bottom - viewport.getBoundingClientRect().top + 20;
    const doc = canvasElement.ownerDocument;
    const page = within(doc.body);
    const header = await waitFor(() => {
      const tile = viewport.querySelector<HTMLButtonElement>(".metro-grouped-list-header[data-sticky] button");
      if (tile !== button) throw new Error("The second group should be pinned");
      const { x, y, width, height } = tile.getBoundingClientRect();
      expect(doc.elementFromPoint(x + width / 2, y + height / 2)).toBe(tile);
      expect(tile.closest("[aria-hidden]")).toBeNull();
      expect(tile.offsetWidth).toBeGreaterThanOrEqual(48);
      expect(tile.offsetHeight).toBeGreaterThanOrEqual(48);
      return tile;
    });
    const scrollTop = viewport.scrollTop;
    await userEvent.click(header);
    const dialog = await page.findByRole("dialog", { name: "Jump to a group" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Return to contacts" }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await expect(header).toHaveFocus();
    await expect(viewport.scrollTop).toBe(scrollTop);
  },
};

export const InterruptedJump: Story = {
  play: async ({ canvas, userEvent, canvasElement }) => {
    const header = await canvas.findByRole("button", { name: "a, show all groups" });
    header.focus();
    await userEvent.keyboard("{Enter}");
    const page = within(canvasElement.ownerDocument.body);
    const dialog = await page.findByRole("dialog", { name: "Jump to a group" });
    within(dialog).getByRole("button", { name: /^s$/u }).click();
    dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await expect(header).toHaveFocus();
  },
};

export const DismissAfterScroll: Story = {
  play: async ({ canvas, userEvent, canvasElement }) => {
    const header = await canvas.findByRole("button", { name: "a, show all groups" });
    header.focus();
    await userEvent.keyboard("{Enter}");
    const page = within(canvasElement.ownerDocument.body);
    const dialog = await page.findByRole("dialog", { name: "Jump to a group" });
    const viewport = canvasElement.querySelector<HTMLElement>(".metro-grouped-list-viewport");
    if (!viewport) throw new Error("Grouped list viewport is missing");
    viewport.scrollTop = viewport.scrollHeight;
    await waitFor(() => expect(header).not.toBeInTheDocument());
    const scrollTop = viewport.scrollTop;
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    const focused = canvasElement.ownerDocument.activeElement;
    await expect(focused).toHaveClass("metro-grouped-list-tile");
    await expect(focused?.getBoundingClientRect().bottom).toBeGreaterThan(viewport.getBoundingClientRect().top);
    await expect(viewport.scrollTop).toBe(scrollTop);
  },
};

export const HideEmptyGroups: Story = {
  args: { hideEmptyGroups: true },
  play: async ({ canvas }) => {
    await canvas.findByRole("button", { name: "a, show all groups" });
    await expect(canvas.queryByRole("button", { name: "#, show all groups" })).toBeNull();
  },
};

interface Shot {
  readonly id: string;
  readonly hue: number;
  readonly title: string;
}

const months = ["January", "February", "March", "April", "May", "June"];
const shots: ItemGroup<Shot>[] = months.map((month, m) => ({
  key: month,
  items: Array.from({ length: m === 2 ? 0 : 5 + ((m * 7) % 9) }, (_, index) => ({
    id: `${month}-${index}`,
    hue: (m * 60 + index * 23) % 360,
    title: `${month} ${index + 1}`,
  })),
}));

export const PhotoGrid: StoryObj<GroupedListProps<Shot>> = {
  render: () => (
    <GroupedList<Shot>
      aria-label="Camera roll"
      groups={shots}
      layout="grid"
      cellWidth={111}
      cellHeight={111}
      getKey={(shot) => shot.id}
      getLabel={(shot) => shot.title}
      selectionMode="multiple"
      renderItem={(shot) => (
        <div style={{ inlineSize: "100%", blockSize: "100%", background: `oklch(0.5 0.12 ${shot.hue})` }}>
          <span className="metro-visually-hidden">{shot.title}</span>
        </div>
      )}
      style={{ blockSize: 600 }}
    />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const page = within(canvasElement.ownerDocument.body);
    await waitFor(() => {
      const tops = canvas.getAllByRole("option").map((option) => Math.round(option.getBoundingClientRect().top));
      expect(tops.length).toBeGreaterThan(1);
      expect(tops.at(0)).toBe(tops.at(1));
    });
    // Longer group names use the list arrangement of the jump list.
    await userEvent.click(canvas.getByRole("button", { name: "January, show all groups" }));
    const dialog = await page.findByRole("dialog");
    await expect(dialog).toHaveAttribute("data-layout", "list");
    await expect(within(dialog).getByRole("button", { name: "March" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
  },
};

const longGroupLabel = "繁體中文的聯絡人群組 Ágj Atlas";

export const WrappedJumpListLabels: Story = {
  args: {
    jumpListLayout: "grid",
    renderJumpListItem: (group) => (group.key === "a" ? longGroupLabel : group.key),
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const header = await canvas.findByRole("button", { name: "a, show all groups" });
    await userEvent.click(header);
    const page = within(canvasElement.ownerDocument.body);
    const dialog = await page.findByRole("dialog", { name: "Jump to a group" });
    const tile = within(dialog).getByRole("button", { name: longGroupLabel });
    await expect(tile.offsetHeight).toBeGreaterThan(tile.offsetWidth);
    await expect(tile.scrollHeight).toBe(tile.clientHeight);
    await expect(tile.scrollWidth).toBe(tile.clientWidth);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await expect(header).toHaveFocus();
  },
};

export const Desktop: Story = {
  parameters: { platform: "desktop" },
  args: { style: { blockSize: 480, maxInlineSize: 480 } },
};
