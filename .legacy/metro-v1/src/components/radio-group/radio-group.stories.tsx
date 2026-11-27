import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { RadioGroup } from "./radio-group.js";

const meta = {
  title: "Forms/RadioGroup",
  component: RadioGroup,
  args: {
    label: "Layout",
    name: "layout",
    defaultValue: "grid",
    orientation: "vertical",
    options: [
      { value: "grid", label: "Grid" },
      { value: "list", label: "List" },
      { value: "map", label: "Map", disabled: true },
    ],
    onValueChange: fn(),
  },
  argTypes: { orientation: { control: "inline-radio", options: ["vertical", "horizontal"] } },
} satisfies Meta<typeof RadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Vertical: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("radio", { name: "Grid" })).toBeChecked();
    await userEvent.click(canvas.getByText("List"));
    await expect(canvas.getByRole("radio", { name: "List" })).toBeChecked();
    await expect(args.onValueChange).toHaveBeenCalledWith(expect.objectContaining({ value: "list" }));
  },
};

export const Horizontal: Story = { args: { orientation: "horizontal" } };
