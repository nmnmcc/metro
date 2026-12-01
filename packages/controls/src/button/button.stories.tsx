import { Icon } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { TextField } from "../text-field/text-field.js";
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
    const button = canvas.getByRole("button", { name: "Save collection" });
    await expect(button.getAnimations()).toHaveLength(0);
    const { width, height } = button.getBoundingClientRect();
    await expect(width).toBeGreaterThanOrEqual(48);
    await expect(height).toBeGreaterThanOrEqual(48);

    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: button },
      { keys: "[/MouseLeft]", target: button.ownerDocument.body },
    ]);
    await expect(args.onClick).not.toHaveBeenCalled();

    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledOnce();
    await waitFor(() => expect(button.getAnimations()).toHaveLength(0));
    await expect(getComputedStyle(button).scale).toBe("1");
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

export const FormActions: Story = {
  render: function Render(args) {
    const [submitted, setSubmitted] = useState("");
    return (
      <form
        className="sb-metro-stack"
        style={{ justifyItems: "start" }}
        onSubmit={(event) => {
          event.preventDefault();
          const collection = new FormData(event.currentTarget).get("collection");
          if (typeof collection === "string") setSubmitted(collection);
        }}
      >
        <TextField label="Collection name" name="collection" defaultValue="Photos" clearButton={false} required />
        <div className="sb-metro-actions">
          <Button {...args}>Preview</Button>
          <Button type="submit" variant="accent">
            Save collection
          </Button>
          <Button type="reset">Reset name</Button>
        </div>
        <output>{submitted ? `Saved ${submitted}` : "Collection not submitted"}</output>
      </form>
    );
  },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Collection name" });
    const preview = canvas.getByRole("button", { name: "Preview" });
    const submit = canvas.getByRole("button", { name: "Save collection" });
    const reset = canvas.getByRole("button", { name: "Reset name" });
    const status = canvas.getByRole("status");
    const previewBounds = preview.getBoundingClientRect();
    const submitBounds = submit.getBoundingClientRect();
    await expect(previewBounds.top - field.getBoundingClientRect().bottom).toBeGreaterThanOrEqual(20);
    await expect(
      Math.max(
        submitBounds.left - previewBounds.right,
        previewBounds.left - submitBounds.right,
        submitBounds.top - previewBounds.bottom,
      ),
    ).toBeGreaterThanOrEqual(10);

    await userEvent.clear(field);
    await userEvent.type(field, "Albums");
    preview.focus();
    await userEvent.keyboard("[Space]");
    await userEvent.keyboard("{Enter}");
    await expect(args.onClick).toHaveBeenCalledTimes(2);
    await expect(status).toHaveTextContent("Collection not submitted");

    submit.focus();
    await userEvent.keyboard("{Enter}");
    await expect(status).toHaveTextContent("Saved Albums");
    await userEvent.click(reset);
    await expect(field).toHaveValue("Photos");
    await userEvent.clear(field);
    await userEvent.click(submit);
    await expect(field).toBeInvalid();
    await expect(status).toHaveTextContent("Saved Albums");
  },
};

export const FocusableDisabled: Story = {
  args: { "aria-disabled": true, type: "submit", children: "Submit export" },
  render: function Render(args) {
    const [submitted, setSubmitted] = useState(false);
    return (
      <form
        className="sb-metro-stack"
        style={{ justifyItems: "start" }}
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
        }}
      >
        <TextField label="Export name" name="export" defaultValue="Photos" clearButton={false} />
        <Button {...args} />
        <output>{submitted ? "Export submitted" : "Export unavailable"}</output>
      </form>
    );
  },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Submit export" });
    await expect(button).toHaveAttribute("aria-disabled", "true");

    await userEvent.click(button);
    button.focus();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("[Space]");
    await userEvent.keyboard("{Enter}");
    canvas.getByRole("textbox", { name: "Export name" }).focus();
    await userEvent.keyboard("{Enter}");

    await expect(args.onClick).not.toHaveBeenCalled();
    await expect(canvas.getByRole("status")).toHaveTextContent("Export unavailable");
  },
};
