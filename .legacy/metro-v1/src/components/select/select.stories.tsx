import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { Select } from "./select.js";

const meta = {
  title: "Forms/Select",
  component: Select,
  args: {
    label: "File format",
    placeholder: "Choose a format",
    options: [
      { value: "jpeg", label: "JPEG" },
      { value: "png", label: "PNG" },
      { value: "webp", label: "WebP" },
      { value: "heic", label: "HEIC", disabled: true },
    ],
    onValueChange: fn(),
  },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const trigger = canvas.getByRole("combobox", { name: "File format" });
    await userEvent.click(trigger);
    await userEvent.click(await canvas.findByRole("option", { name: "PNG" }));
    await waitFor(() => expect(trigger).toHaveTextContent("PNG"));
    await expect(args.onValueChange).toHaveBeenCalledWith(expect.objectContaining({ value: ["png"] }));
  },
};

export const WithValue: Story = { args: { defaultValue: ["webp"] } };

export const Multiple: Story = { args: { multiple: true, defaultValue: ["jpeg", "png"] } };
