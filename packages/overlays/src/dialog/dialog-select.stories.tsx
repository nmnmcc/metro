import { Button, Select } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { Dialog } from "./dialog.js";

const meta = {
  title: "Overlays/Dialog/Select",
  component: Dialog,
  parameters: { platform: "desktop" },
  args: {
    title: "Choose an export location",
    trigger: (props) => <Button {...props}>Export options</Button>,
    closeLabel: "Cancel",
    children: (
      <Select
        label="Location"
        defaultValue="coast"
        options={[
          { value: "coast", label: "Coast" },
          { value: "mountains", label: "Mountains" },
        ]}
      />
    ),
  },
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NestedSelect: Story = {
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Export options" });
    await userEvent.click(trigger);
    const dialog = await canvas.findByRole("dialog", { name: "Choose an export location" });
    const controls = within(dialog);
    await waitFor(() => expect(controls.getByRole("button", { name: "Cancel" })).toHaveFocus());

    const select = controls.getByRole("combobox", { name: "Location" });
    await userEvent.click(select);
    const option = await controls.findByRole("option", { name: "Mountains" });
    await waitFor(() => expect(option.closest("[popover]")?.matches(":popover-open")).toBe(true));
    await userEvent.click(option);
    await expect(select).toHaveTextContent("Mountains");
    await expect(select).toHaveFocus();

    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await expect(controls.getByRole("listbox")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(controls.queryByRole("listbox")).not.toBeInTheDocument());
    await expect(dialog).toBeVisible();
    await expect(select).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(dialog).not.toBeVisible();
  },
};
