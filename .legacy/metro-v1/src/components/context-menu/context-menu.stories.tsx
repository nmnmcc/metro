import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { Text } from "../text/text.js";
import { ContextMenu } from "./context-menu.js";

const onDetails = fn();

const meta = {
  title: "Overlays/ContextMenu",
  component: ContextMenu,
  args: {
    label: "Photo actions",
    commands: [
      { id: "details", label: "Show details", icon: "info", onSelect: onDetails },
      { id: "select", label: "Select photo", icon: "select", onSelect: fn() },
    ],
    children: <Text style={{ padding: 20, border: "1px solid currentColor" }}>Coast photo</Text>,
  },
  parameters: {
    docs: {
      description: {
        component:
          "Opens with right-click, long press, the Menu key or Shift+F10, and from a visible trigger. Editable text keeps the host menu.",
      },
    },
  },
} satisfies Meta<typeof ContextMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.pointer({ keys: "[MouseRight]", target: canvas.getByText("Coast photo") });
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Show details" }));
    await expect(onDetails).toHaveBeenCalledOnce();
    await waitFor(() => expect(canvas.getByRole("button", { name: "Photo actions" })).toHaveFocus());
  },
};
