import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";
import { Text } from "../text/text.js";
import { SortableList } from "./sortable-list.js";
import type { SortableListProps } from "./sortable-list.js";

type Args = Omit<SortableListProps<string>, "items" | "onReorder">;

function Places(args: Args) {
  const [items, setItems] = useState(["Coast", "Mountains", "Riverside"]);
  return <SortableList {...args} items={items} onReorder={setItems} />;
}

const meta = {
  title: "Collection/SortableList",
  component: Places,
  args: {
    getId: (item) => item,
    renderItem: (item) => <Text>{item}</Text>,
    dragLabel: (item) => `Move ${item} with arrow keys or drag`,
    moveUpLabel: "Move up",
    moveDownLabel: "Move down",
    announceMove: (item, position, count) => `${item} moved to position ${position} of ${count}.`,
  },
  parameters: {
    controls: { include: ["moveUpLabel", "moveDownLabel"] },
    docs: {
      description: {
        component:
          "Drag the grip, use Arrow Up/Down on it, or use the visible move buttons. Each move is announced through a live region.",
      },
    },
  },
} satisfies Meta<typeof Places>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const handle = canvas.getByRole("button", { name: "Move Coast with arrow keys or drag" });
    handle.focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("Coast moved to position 2 of 3."));
    const rows = canvas.getAllByRole("listitem").map((row) => row.textContent);
    await expect(rows[0]).toContain("Mountains");
    await expect(rows[1]).toContain("Coast");
  },
};
