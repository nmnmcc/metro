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
      <form className="sb-metro-stack" style={{ justifyItems: "start" }}>
        <RadioGroup {...args} value={value} onValueChange={setValue} />
        <output data-testid="value">{value}</output>
        <Button type="reset">Reset</Button>
      </form>
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText("Large"));
    await expect(canvas.getByTestId("value")).toHaveTextContent("large");
    const large = canvas.getByRole("radio", { name: "Large" });
    await expect(large).toBeChecked();
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await expect(large).toBeChecked();
  },
};

/** Required: the form will not submit until an option is chosen; reset restores the default. */
export const InAForm: Story = {
  args: {
    defaultValue: null,
    required: true,
    name: "size",
    error: "Choose a size to continue.",
    onValueChange: fn(),
    children: (
      <>
        <Radio value="small" aria-describedby="small-size-help">
          Small
        </Radio>
        <Radio value="medium">Medium</Radio>
        <Radio value="large">Large</Radio>
      </>
    ),
  },
  render: (args) => (
    <form className="sb-metro-stack" onSubmit={(event) => event.preventDefault()} style={{ justifyItems: "start" }}>
      <RadioGroup {...args} />
      <p id="small-size-help">Fits in an email.</p>
      <Button type="reset">Reset</Button>
    </form>
  ),
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const form = canvasElement.querySelector("form");
    const small = canvas.getByRole("radio", { name: "Small" });
    const large = canvas.getByRole("radio", { name: "Large" });
    await expect(form?.checkValidity()).toBe(false);
    const error = canvas.getByText("Choose a size to continue.");
    await expect(small).toHaveAccessibleDescription("Fits in an email. Choose a size to continue.");
    await userEvent.hover(small);
    await expect(small).toHaveStyle({ borderColor: getComputedStyle(error).color });
    await userEvent.click(canvas.getByText("Large"));
    await expect(form?.checkValidity()).toBe(true);
    await expect(new FormData(form ?? undefined).get("size")).toBe("large");
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(large).not.toBeChecked());
    await expect(form?.checkValidity()).toBe(false);
    await userEvent.click(canvas.getByText("Large"));
    await expect(large).toBeChecked();
    await expect(args.onValueChange).toHaveBeenCalledTimes(2);
    await expect(args.onValueChange).toHaveBeenLastCalledWith("large");
  },
};

/** An external form can validate, submit, and reset the group. */
export const ExternalForm: Story = {
  args: {
    name: "size",
    form: "size-form",
    children: (
      <>
        <Radio value="small" required>
          Small
        </Radio>
        <Radio value="medium">Medium</Radio>
        <Radio value="large">Large</Radio>
      </>
    ),
  },
  render: (args) => (
    <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
      <RadioGroup {...args} />
      <form id="size-form" onSubmit={(event) => event.preventDefault()}>
        <Button type="reset">Reset</Button>
      </form>
    </div>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const form = canvasElement.querySelector<HTMLFormElement>("#size-form");
    const group = canvasElement.querySelector("fieldset");
    const small = canvas.getByRole("radio", { name: "Small" });
    const medium = canvas.getByRole("radio", { name: "Medium" });
    await expect(group?.form).toBe(form);
    await expect(small).toBeRequired();
    await expect(new FormData(form ?? undefined).get("size")).toBe("medium");
    await userEvent.click(canvas.getByText("Small"));
    await expect(small).toBeChecked();
    await expect(new FormData(form ?? undefined).get("size")).toBe("small");
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await expect(medium).toBeChecked();
  },
};

/** Right-to-left navigation skips disabled choices and wraps at the end. */
export const RightToLeft: Story = {
  globals: { locale: "ar" },
  args: {
    orientation: "horizontal",
    defaultValue: "small",
    children: (
      <>
        <Radio value="small">Small</Radio>
        <Radio value="medium" disabled>
          Medium
        </Radio>
        <Radio value="large">Large</Radio>
      </>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    const small = canvas.getByRole("radio", { name: "Small" });
    const large = canvas.getByRole("radio", { name: "Large" });
    await expect(large.getBoundingClientRect().left).toBeLessThan(small.getBoundingClientRect().left);
    await userEvent.tab();
    await expect(small).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(large).toBeChecked();
    await expect(large).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(small).toBeChecked();
    await expect(small).toHaveFocus();
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  args: {
    children: (
      <>
        <Radio value="small">小</Radio>
        <Radio value="medium">中</Radio>
        <Radio value="large">大</Radio>
      </>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    const small = canvas.getByText("小");
    const first = small.closest("label")?.getBoundingClientRect();
    const second = canvas.getByText("中").closest("label")?.getBoundingClientRect();
    await expect(first?.width).toBeGreaterThanOrEqual(48);
    await expect(first?.height).toBeGreaterThanOrEqual(48);
    await expect((second?.top ?? 0) - (first?.bottom ?? 0)).toBeGreaterThanOrEqual(10);
    await userEvent.click(small);
    await expect(canvas.getByRole("radio", { name: "小" })).toBeChecked();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("radio", { name: "Medium" })).toBeDisabled();
  },
};

/** The disabled state inherits from a parent fieldset. */
export const InDisabledFieldset: Story = {
  render: (args) => (
    <fieldset disabled>
      <legend>Photo preferences</legend>
      <RadioGroup {...args} />
    </fieldset>
  ),
  play: async ({ canvas, userEvent }) => {
    const medium = canvas.getByRole("radio", { name: "Medium" });
    await expect(medium).toBeDisabled();
    await expect(medium.closest("label")).toHaveStyle({ cursor: "default" });
    await expect(canvas.getByText("Photo size")).toHaveStyle({
      color: getComputedStyle(canvas.getByText("Medium")).color,
    });
    await userEvent.tab();
    await expect(medium).not.toHaveFocus();
  },
};
