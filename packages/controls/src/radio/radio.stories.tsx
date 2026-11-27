import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { Button } from "../button/button.js";
import { Radio, RadioGroup } from "./radio.js";

const meta = {
  title: "Controls/Choices/Radio",
  component: RadioGroup,
  args: {
    label: "Photo size",
    defaultValue: "medium",
    onValueChange: fn(),
    children: (
      <>
        <Radio value="small">Small</Radio>
        <Radio value="medium">Medium</Radio>
        <Radio value="large">Large</Radio>
      </>
    ),
  },
  parameters: { layout: "padded", controls: { exclude: ["children"] } },
} satisfies Meta<typeof RadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One Tab stop for the group; the arrow keys move the selection; a click selects. */
export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("group", { name: "Photo size" })).toBeVisible();
    const medium = canvas.getByRole("radio", { name: "Medium" });
    await expect(medium).toBeChecked();
    await userEvent.tab();
    await expect(medium).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(canvas.getByRole("radio", { name: "Large" })).toBeChecked();
    await expect(args.onValueChange).toHaveBeenLastCalledWith("large");
    await userEvent.click(canvas.getByText("Small"));
    await expect(canvas.getByRole("radio", { name: "Small" })).toBeChecked();
    await expect(args.onValueChange).toHaveBeenLastCalledWith("small");
  },
};

export const Horizontal: Story = {
  args: { orientation: "horizontal" },
  play: async ({ canvas }) => {
    const small = canvas.getByRole("radio", { name: "Small" }).getBoundingClientRect();
    const large = canvas.getByRole("radio", { name: "Large" }).getBoundingClientRect();
    await expect(Math.abs(small.top - large.top)).toBeLessThan(2);
  },
};

/** A controlled group. */
export const Controlled: Story = {
  render: function Render({ defaultValue = "small", ...args }) {
    const [value, setValue] = useState(defaultValue);
    return (
      <>
        <RadioGroup {...args} value={value} onValueChange={setValue} />
        <output data-testid="value">{value}</output>
      </>
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText("Large"));
    await expect(canvas.getByTestId("value")).toHaveTextContent("large");
    await expect(canvas.getByRole("radio", { name: "Large" })).toBeChecked();
  },
};

/** Required: the form will not submit until an option is chosen; reset restores the default. */
export const InAForm: Story = {
  args: { defaultValue: null, required: true, name: "size", error: "Choose a size to continue." },
  render: (args) => (
    <form
      onSubmit={(event) => event.preventDefault()}
      style={{ display: "grid", gap: "1.25rem", justifyItems: "start" }}
    >
      <RadioGroup {...args} />
      <Button type="reset">Reset</Button>
    </form>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const form = canvasElement.querySelector("form");
    await expect(form?.checkValidity()).toBe(false);
    await expect(canvas.getByRole("radio", { name: "Small" })).toHaveAccessibleDescription(
      "Choose a size to continue.",
    );
    await userEvent.click(canvas.getByText("Large"));
    await expect(form?.checkValidity()).toBe(true);
    await expect(new FormData(form ?? undefined).get("size")).toBe("large");
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(canvas.getByRole("radio", { name: "Large" })).not.toBeChecked());
  },
};

export const Phone: Story = { parameters: { platform: "phone" } };

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("radio", { name: "Medium" })).toBeDisabled();
  },
};
