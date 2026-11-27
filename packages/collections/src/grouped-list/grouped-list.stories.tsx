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
  "Aaliyah Brooks", "Adam Fischer", "Aiko Mori", "Amara Nwosu", "Anton Petrov", "Beatriz Costa", "Bilal Rahman",
  "Bruno Keller", "Camille Laurent", "Carlos Mendes", "Chen Wei", "Clara Jensen", "Dalia Haddad", "Daniel Novak",
  "Diego Herrera", "Elena Rossi", "Emeka Obi", "Erik Lund", "Fatima Zahra", "Felix Wagner", "Freya Holm",
  "Gabriel Silva", "Grace Kim", "Hana Sato", "Hugo Martin", "Ibrahim Diallo", "Ines Duarte", "Isaac Levi",
  "Jakub Nowak", "Jana Horák", "Julia Berg", "Kai Andersen", "Kemal Aydın", "Lara Weiss", "Leo Moreau",
  "Lucía Romero", "Maya Patel", "Mei Lin", "Mateo Ruiz", "Nadia Karim", "Nico Bauer", "Noah Cohen",
  "Olga Ivanova", "Omar Farouk", "Paula Nieminen", "Pedro Alves", "Rafael Souza", "Rania Saleh", "Rosa Bianchi",
  "Sara Lindgren", "Sofia Marino", "Sven Olsen", "Tariq Aziz", "Tomás Vega", "Uma Reddy", "Valentina Greco",
  "Victor Hugo", "Wen Zhao", "Willem de Vries", "Yara Haddad", "Yusuf Kaya",
];

const contacts: Contact[] = names.map((name, index) => ({
  id: `c${index + 1}`,
  name,
  detail: index % 3 === 0 ? "mobile" : index % 3 === 1 ? "work" : "home",
}));

function alphabet(list: readonly Contact[]): ItemGroup<Contact>[] {
  return ["#", ..."abcdefghijklmnopqrstuvwxyz"].map((letter) => ({
    key: letter,
    items: list.filter((contact) =>
      letter === "#" ? !/^[a-z]/i.test(contact.name) : contact.name.toLowerCase().startsWith(letter),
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
    layout: "fullscreen",
    platform: "phone",
    docs: {
      description: {
        component:
          "A long grouped list with a pinned group header. Tap a header to open the jump list of every group (empty ones dimmed); choose one to bring it to the top.",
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
    await userEvent.click(canvas.getAllByRole("option")[0] as HTMLElement);
    await expect(args.onItemClick).toHaveBeenCalledWith(contacts[0], "c1");

    await userEvent.click(header);
    const dialog = await page.findByRole("dialog", { name: "Jump to a group" });
    await expect(dialog).toHaveAttribute("open");
    const tiles = within(dialog).getAllByRole("button");
    await expect(tiles).toHaveLength(27);
    // Empty groups are dimmed and unavailable.
    await expect(within(dialog).getByRole("button", { name: "q" })).toBeDisabled();
    await expect(within(dialog).getByRole("button", { name: "x" })).toBeDisabled();
    await userEvent.click(within(dialog).getByRole("button", { name: "s" }));
    await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
    // The chosen group comes to the top and its first item takes focus.
    await waitFor(() => expect(document.activeElement).toHaveTextContent("Sara Lindgren"));
    const sticky = canvasElement.querySelector(".metro-grouped-list-sticky");
    await waitFor(() => expect(sticky?.textContent).toBe("s"));
  },
};

export const KeyboardJumpList: Story = {
  play: async ({ canvas, userEvent, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const header = await canvas.findByRole("button", { name: "a, show all groups" });
    header.focus();
    await userEvent.keyboard("{Enter}");
    const dialog = await page.findByRole("dialog", { name: "Jump to a group" });
    // Focus starts on the tile of the group whose header opened the list.
    await waitFor(() => expect(document.activeElement).toHaveTextContent("a"));
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(document.activeElement).toHaveTextContent("b"));
    await userEvent.keyboard("{ArrowDown}");
    await expect(dialog.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(header));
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
        <div
          role="img"
          aria-label={shot.title}
          style={{ inlineSize: "100%", blockSize: "100%", background: `oklch(0.5 0.12 ${shot.hue})` }}
        />
      )}
      style={{ blockSize: 600 }}
    />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const page = within(canvasElement.ownerDocument.body);
    await waitFor(() => {
      const [first, second] = canvas.getAllByRole("option");
      expect(Math.round(first?.getBoundingClientRect().top ?? 0)).toBe(Math.round(second?.getBoundingClientRect().top ?? 1));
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

export const Desktop: Story = {
  parameters: { platform: "desktop" },
  args: { style: { blockSize: 480, maxInlineSize: 480 } },
};
