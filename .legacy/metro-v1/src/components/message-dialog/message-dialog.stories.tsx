import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { Button } from "../button/button.js";
import { MessageDialog } from "./message-dialog.js";

const meta = {
  title: "Overlays/MessageDialog",
  component: MessageDialog,
  args: {
    title: "Remove selected photos?",
    description: "This removes the photos from this collection.",
    closeLabel: "Cancel",
    role: "alertdialog",
    trigger: (props) => <Button {...props}>Remove photos</Button>,
  },
  parameters: { controls: { exclude: ["trigger", "children"] } },
} satisfies Meta<typeof MessageDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

const onRemove = fn();

export const Confirmation: Story = {
  args: {
    children: (close) => (
      <Button
        variant="danger"
        onClick={() => {
          onRemove();
          close();
        }}
      >
        Remove
      </Button>
    ),
  },
  play: async ({ canvas, userEvent, step }) => {
    const trigger = canvas.getByRole("button", { name: "Remove photos" });
    await step("Focus starts on the safe action", async () => {
      await userEvent.click(trigger);
      const dialog = await canvas.findByRole("alertdialog", { name: "Remove selected photos?" });
      await waitFor(() => expect(canvas.getByRole("button", { name: "Cancel" })).toHaveFocus());
      await waitFor(() => expect(dialog).toBeVisible());
    });
    await step("Escape closes and restores focus", async () => {
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(trigger).toHaveFocus());
    });
    await step("Confirming runs the command", async () => {
      await userEvent.click(trigger);
      await userEvent.click(await canvas.findByRole("button", { name: "Remove" }));
      await expect(onRemove).toHaveBeenCalledOnce();
    });
  },
};

export const Informational: Story = {
  args: {
    title: "The collection needs a location",
    description: "Choose a location before you continue.",
    closeLabel: "OK",
    role: "dialog",
    trigger: (props) => <Button {...props}>Open message</Button>,
  },
};
