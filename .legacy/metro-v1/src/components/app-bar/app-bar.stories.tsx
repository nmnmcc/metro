import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { AppBar } from "./app-bar.js";

const meta = {
  title: "Patterns/AppBar",
  component: AppBar,
  parameters: { layout: "fullscreen" },
  args: {
    edge: "bottom",
    label: "Photo commands",
    closeLabel: "Close",
    commands: [],
  },
  argTypes: { edge: { control: "inline-radio", options: ["top", "bottom"] } },
} satisfies Meta<typeof AppBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Bottom: Story = {
  args: { create: { id: "add", label: "Add photos", onAction: fn() } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Photo commands" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: "Close" })).toHaveFocus());
    await userEvent.click(canvas.getByRole("button", { name: "Add photos" }));
    await expect(args.create?.onAction).toHaveBeenCalledOnce();
  },
};

export const TopNavigation: Story = {
  args: {
    edge: "top",
    label: "Navigation",
    commands: [
      { id: "library", label: "Photo library", icon: "image", href: "#" },
      { id: "albums", label: "Albums", icon: "grid", href: "#albums" },
      { id: "places", label: "Places", icon: "next", href: "#places" },
    ],
  },
};

/** Selection commands sit at the start edge; the bar stays open while items are selected. */
export const WithSelection: Story = {
  render: function Render(args) {
    const [count, setCount] = useState(2);
    return (
      <AppBar
        {...args}
        open={count > 0}
        status={`${count} selected`}
        selection={[
          { id: "all", label: "Select all", icon: "select", keepOpen: true, onAction: () => setCount(6) },
          { id: "clear", label: "Clear selection", icon: "close", onAction: () => setCount(0) },
        ]}
      />
    );
  },
};
