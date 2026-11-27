import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { Button } from "../button/button.js";
import { TextField } from "./text-field.js";

const meta = {
  title: "Controls/Text input/TextField",
  component: TextField,
  args: { label: "Album name", placeholder: "Summer trip", onValueChange: fn() },
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ maxInlineSize: "22rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Typing reports each value; on desktop the clear button appears while the field is focused and has text. */
export const Default: Story = {
  play: async ({ args, canvas, step }) => {
    const field = canvas.getByRole("textbox", { name: "Album name" });
    await step("No clear button while empty", async () => {
      await userEvent.click(field);
      await expect(canvas.queryByRole("button", { name: "Clear text" })).toBeNull();
    });
    await step("Typing shows it", async () => {
      await userEvent.type(field, "Coast");
      await expect(args.onValueChange).toHaveBeenLastCalledWith("Coast");
      await expect(canvas.getByRole("button", { name: "Clear text" })).toBeVisible();
    });
    await step("Clear empties the field and keeps focus", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Clear text" }));
      await expect(field).toHaveValue("");
      await expect(field).toHaveFocus();
      await expect(args.onValueChange).toHaveBeenLastCalledWith("");
      await expect(canvas.queryByRole("button", { name: "Clear text" })).toBeNull();
    });
    await step("Leaving the field hides the clear button", async () => {
      await userEvent.type(field, "Hills");
      await userEvent.tab();
      await expect(canvas.queryByRole("button", { name: "Clear text" })).toBeNull();
    });
  },
};

/** A controlled field: the clear button goes through `onValueChange` like typing does. */
export const Controlled: Story = {
  render: function Render(args) {
    const [value, setValue] = useState("Lake");
    return (
      <>
        <TextField {...args} value={value} onValueChange={setValue} />
        <output data-testid="mirror">{value}</output>
      </>
    );
  },
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Album name" });
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("button", { name: "Clear text" }));
    await expect(field).toHaveValue("");
    await expect(canvas.getByTestId("mirror")).toHaveTextContent("");
  },
};

/** Inline error text (METRO.md §6.2) says how to fix the value and is tied to the field. */
export const WithError: Story = {
  args: { defaultValue: "a", error: "Use at least 3 characters." },
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Album name" });
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toHaveAccessibleDescription("Use at least 3 characters.");
  },
};

/** Native constraint validation shows as inline error text instead of the browser bubble, then clears. */
export const Required: Story = {
  args: { required: true, name: "album" },
  render: (args) => (
    <form
      onSubmit={(event) => event.preventDefault()}
      style={{ display: "grid", gap: "1.25rem", justifyItems: "start" }}
    >
      <TextField {...args} />
      <Button type="submit">Create album</Button>
    </form>
  ),
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Album name" });
    await userEvent.click(canvas.getByRole("button", { name: "Create album" }));
    await waitFor(() => expect(field).toHaveAttribute("aria-invalid", "true"));
    await expect(field).toHaveFocus();
    await expect(field.getAttribute("aria-describedby")).toBeTruthy();
    await userEvent.type(field, "Coast");
    await waitFor(() => expect(field).not.toHaveAttribute("aria-invalid"));
  },
};

/** A multi-line field grows with its text; Enter adds a line. */
export const Multiline: Story = {
  args: { label: "Description", multiline: true, rows: 2, placeholder: "What is this album about?" },
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Description" });
    const before = field.getBoundingClientRect().height;
    await userEvent.type(field, "One{Enter}Two{Enter}Three{Enter}Four");
    await expect(field).toHaveValue("One\nTwo\nThree\nFour");
    await waitFor(() => expect(field.getBoundingClientRect().height).toBeGreaterThan(before));
    await expect(canvas.queryByRole("button", { name: "Clear text" })).toBeNull();
  },
};

/** A length counter ("12/140") marks text over the limit; the field then reports itself invalid. */
export const Counter: Story = {
  args: { label: "Status", counter: { limit: 10 }, placeholder: "What's new?", clearButton: false },
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Status" });
    await expect(canvas.getByText("0/10")).toBeVisible();
    await userEvent.type(field, "Hello");
    await expect(canvas.getByText("5/10")).toBeVisible();
    await expect(field).toHaveAccessibleDescription("5 of 10 characters");
    await userEvent.type(field, " world!");
    await expect(canvas.getByText("12/10")).toBeVisible();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toBeInvalid();
  },
};

const send = fn();

/** An action glyph button inside the field (hidden while empty). */
export const Action: Story = {
  args: { label: "Message", action: { icon: "send", label: "Send", onClick: send, hideWhenEmpty: true } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Send" })).toBeNull();
    await userEvent.type(canvas.getByRole("textbox", { name: "Message" }), "On my way");
    await userEvent.click(canvas.getByRole("button", { name: "Send" }));
    await expect(send).toHaveBeenCalledOnce();
  },
};

/** Phone: larger text, a 3px border, the hint hides while focused, and no clear button. */
export const Phone: Story = {
  args: { label: "Album name", placeholder: "Summer trip", counter: { limit: 40 }, maxLength: 60 },
  parameters: { platform: "phone" },
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Album name" });
    await userEvent.type(field, "Coast");
    await expect(canvas.queryByRole("button", { name: "Clear text" })).toBeNull();
    await expect(canvas.getByText("5/40")).toBeVisible();
  },
};

/** Form reset restores the default text and the counter follows. */
export const FormReset: Story = {
  args: { label: "Caption", defaultValue: "Sunset", counter: { limit: 20 }, name: "caption" },
  render: (args) => (
    <form style={{ display: "grid", gap: "1.25rem", justifyItems: "start" }}>
      <TextField {...args} />
      <Button type="reset">Reset</Button>
    </form>
  ),
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Caption" });
    await userEvent.type(field, " over the bay");
    await expect(canvas.getByText("19/20")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await expect(field).toHaveValue("Sunset");
    await waitFor(() => expect(canvas.getByText("6/20")).toBeVisible());
  },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: "Summer trip" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Album name" })).toBeDisabled();
  },
};
