import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { iconNames } from "../icon/paths.js";
import { IconButton } from "./icon-button.js";

const meta = {
  title: "Foundation/IconButton",
  component: IconButton,
  args: { icon: "settings", label: "Settings", showLabel: false, onClick: fn() },
  argTypes: { icon: { control: "select", options: iconNames } },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Settings" });
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const WithLabel: Story = { args: { icon: "close", label: "Close", showLabel: true } };
