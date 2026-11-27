import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { Icon } from "../icon/icon.js";
import { Button } from "./button.js";

const meta = {
  title: "Foundation/Button",
  component: Button,
  args: { children: "Save collection", variant: "default", disabled: false, onClick: fn() },
  argTypes: {
    variant: { control: "inline-radio", options: ["default", "primary", "quiet", "danger"] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save collection" }));
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const Primary: Story = { args: { variant: "primary" } };

export const Quiet: Story = { args: { variant: "quiet" } };

export const Danger: Story = { args: { variant: "danger", children: "Remove" } };

export const Disabled: Story = {
  args: { disabled: true, children: "Archive" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Archive" })).toBeDisabled();
  },
};

export const WithIcon: Story = {
  args: {
    variant: "primary",
    children: (
      <>
        <Icon name="share" />
        Share photo
      </>
    ),
  },
};
