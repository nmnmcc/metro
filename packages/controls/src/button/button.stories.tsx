import { Icon } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { Button } from "./button.js";

const meta = {
  title: "Controls/Buttons/Button",
  component: Button,
  args: { children: "Save collection", variant: "default", disabled: false, onClick: fn() },
  argTypes: { variant: { control: "inline-radio", options: ["default", "accent"] } },
  parameters: { layout: "padded" },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save collection" }));
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const Accent: Story = { args: { variant: "accent" } };

export const Disabled: Story = {
  args: { disabled: true, children: "Archive" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Archive" })).toBeDisabled();
  },
};

export const WithIcon: Story = {
  args: {
    children: (
      <>
        <Icon name="share" />
        Share photo
      </>
    ),
  },
};
