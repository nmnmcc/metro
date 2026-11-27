import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { CommandMenu } from "./command-menu.js";

const onSort = fn();

const meta = {
  title: "Overlays/CommandMenu",
  component: CommandMenu,
  args: {
    label: "Sort",
    commands: [
      { id: "newest", label: "Newest first", icon: "sort", onSelect: () => onSort("newest") },
      { id: "name", label: "Photo name", onSelect: () => onSort("name") },
      { id: "place", label: "Place", disabled: true, onSelect: () => onSort("place") },
    ],
  },
} satisfies Meta<typeof CommandMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Photo name" }));
    await expect(onSort).toHaveBeenCalledWith("name");
  },
};
