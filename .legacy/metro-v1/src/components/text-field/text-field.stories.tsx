import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";
import { TextField } from "./text-field.js";

const meta = {
  title: "Forms/TextField",
  component: TextField,
  args: { label: "Collection name", hint: "Use at least three characters.", placeholder: "", disabled: false },
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("textbox", { name: "Collection name" });
    await expect(input).toHaveAccessibleDescription("Use at least three characters.");
    await userEvent.type(input, "Coast");
    await expect(input).toHaveValue("Coast");
  },
};

export const WithError: Story = {
  args: { defaultValue: "Co", error: "Enter a name with at least three characters." },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox")).toBeInvalid();
  },
};

export const Search: Story = { args: { type: "search", label: "Find a photo", hint: undefined } };

/** Validates on input and clears the error once the value becomes valid. */
export const LiveValidation: Story = {
  render: function Render(args) {
    const [value, setValue] = useState("");
    const invalid = value.length > 0 && value.trim().length < 3;
    return (
      <TextField
        {...args}
        value={value}
        error={invalid ? "Enter a name with at least three characters." : undefined}
        onChange={(event) => setValue(event.currentTarget.value)}
      />
    );
  },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("textbox", { name: "Collection name" });
    await userEvent.type(input, "Co");
    await expect(input).toBeInvalid();
    await userEvent.type(input, "ast");
    await expect(input).toBeValid();
  },
};
