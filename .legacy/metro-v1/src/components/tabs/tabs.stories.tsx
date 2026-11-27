import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Text } from "../text/text.js";
import { Tabs } from "./tabs.js";

const meta = {
  title: "Patterns/Tabs",
  component: Tabs,
  args: {
    label: "Component categories",
    items: [
      { value: "controls", label: "Controls", content: <Text as="p">Form controls.</Text> },
      { value: "commands", label: "Commands", content: <Text as="p">Menus and flyouts.</Text> },
      { value: "progress", label: "Progress", content: <Text as="p">Waiting and feedback.</Text> },
      { value: "archive", label: "Archive", content: null, disabled: true },
    ],
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const first = canvas.getByRole("tab", { name: "Controls" });
    await waitFor(() => expect(first).toHaveAttribute("aria-selected", "true"));
    await userEvent.click(first);
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("tab", { name: "Commands" })).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(canvas.getByText("Menus and flyouts.")).toBeVisible());
  },
};
