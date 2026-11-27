import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { Button } from "../button/button.js";
import { Notice } from "./notice.js";

const meta = {
  title: "Patterns/Notice",
  component: Notice,
  args: { kind: "info", open: true, children: "The collection has changes waiting to be synced." },
  argTypes: { kind: { control: "inline-radio", options: ["info", "success", "warning", "error"] } },
} satisfies Meta<typeof Notice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Info: Story = {};

export const Success: Story = { args: { kind: "success", children: "Collection saved." } };

export const Warning: Story = {
  args: { kind: "warning", close: { label: "Dismiss warning", onClose: fn() } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Dismiss warning" }));
    await expect(args.close?.onClose).toHaveBeenCalledOnce();
  },
};

export const ErrorWithAction: Story = {
  args: {
    kind: "error",
    children: "Sync failed. Check the connection and try again.",
    action: <Button>Retry sync</Button>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Sync failed");
  },
};
