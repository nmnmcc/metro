import type { Meta, StoryObj } from "@storybook/react-vite";
import { createAgent } from "@ui-sdk/react/agent";
import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
import { Checkbox } from "./checkbox.js";

const meta = {
  title: "Controls/Choices/Checkbox",
  component: Checkbox,
  args: { label: "Include videos", onCheckedChange: fn() },
  parameters: { layout: "padded" },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A click on the label or Space toggles it. */
export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const box = canvas.getByRole("checkbox", { name: "Include videos" });
    await expect(box).not.toBeChecked();
    await userEvent.click(canvas.getByText("Include videos"));
    await expect(box).toBeChecked();
    await expect(args.onCheckedChange).toHaveBeenCalledOnce();
    await expect(args.onCheckedChange).toHaveBeenCalledWith(true);
    await userEvent.keyboard(" ");
    await expect(box).not.toBeChecked();
    await expect(args.onCheckedChange).toHaveBeenNthCalledWith(2, false);
  },
};

export const Checked: Story = {
  args: { defaultChecked: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox", { name: "Include videos" })).toBeChecked();
  },
};

export const ShortPhoneLabel: Story = {
  args: { label: "I" },
  parameters: { platform: "phone" },
  play: async ({ canvas }) => {
    const target = canvas.getByRole("checkbox", { name: "I" }).closest("label");
    const bounds = target?.getBoundingClientRect();
    await expect(bounds?.width).toBeGreaterThanOrEqual(48);
    await expect(bounds?.height).toBeGreaterThanOrEqual(48);
  },
};

/** The mixed state of a parent whose items are only partly selected. */
export const Indeterminate: Story = {
  args: { label: "All photos", defaultChecked: "indeterminate" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox", { name: "All photos" })).toBePartiallyChecked();
  },
};

export const Disabled: Story = {
  args: { disabled: true, defaultChecked: true },
  play: async ({ args, canvas, userEvent }) => {
    const box = canvas.getByRole("checkbox", { name: "Include videos" });
    await expect(box).toBeDisabled();
    await expect(box).toBeChecked();
    await userEvent.click(canvas.getByText("Include videos"));
    await expect(box).toBeChecked();
    await expect(args.onCheckedChange).not.toHaveBeenCalled();
  },
};

export const ReadOnlyAndDisabledFieldset: Story = {
  args: { label: "Keep original photos", name: "originals", defaultChecked: true, readOnly: true },
  render: (args) => (
    <form aria-label="Photo archive" className="sb-metro-stack" style={{ justifyItems: "start" }}>
      <Checkbox {...args} />
      <fieldset disabled>
        <legend>Unavailable options</legend>
        <Checkbox label="Include captions" name="captions" defaultChecked />
      </fieldset>
      <Button>Cancel</Button>
    </form>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const readOnly = canvas.getByRole("checkbox", { name: "Keep original photos" });
    const disabled = canvas.getByRole("checkbox", { name: "Include captions" });
    await expect(readOnly).toBeChecked();
    await expect(readOnly).toHaveAttribute("aria-readonly", "true");
    await expect(canvas.getByText("Keep original photos")).toHaveStyle({ cursor: "default" });
    await expect(disabled).toBeDisabled();
    await expect(disabled).toHaveAttribute("data-disabled");
    await userEvent.tab();
    await expect(readOnly).toHaveFocus();
    await userEvent.keyboard(" ");
    await userEvent.click(canvas.getByText("Keep original photos"));
    await expect(readOnly).toBeChecked();
    await expect(args.onCheckedChange).not.toHaveBeenCalled();
    const form = canvas.getByRole<HTMLFormElement>("form", { name: "Photo archive" });
    await expect([...new FormData(form)]).toEqual([["originals", "on"]]);
    readOnly.focus();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Cancel" })).toHaveFocus();
  },
};

const agent = createAgent();

export const Form: Story = {
  args: { name: "videos", value: "included" },
  render: (args) => (
    <form aria-label="Media preferences">
      <Checkbox {...args} />
    </form>
  ),
  play: async ({ canvas }) => {
    const box = canvas.getByRole("checkbox", { name: "Include videos" });
    const form = canvas.getByRole<HTMLFormElement>("form", { name: "Media preferences" });
    const control = agent.snapshot().find((entry) => !entry.offPage && entry.label === "Include videos");
    await expect(control?.component).toBe("checkbox");
    await expect(control?.actions).toContain("setChecked");
    const result = await agent.act({ steps: [{ ref: "Include videos", action: "setChecked", args: [true] }] });
    await expect(result.ok, result.error?.message).toBe(true);
    await expect(box).toBeChecked();
    await expect(new FormData(form).get("videos")).toBe("included");
    form.reset();
    await waitFor(() => expect(box).not.toBeChecked());
    await expect(new FormData(form).has("videos")).toBe(false);
  },
};

export const RequiredExternalForm: Story = {
  args: {
    label: "Include all photos",
    defaultChecked: "indeterminate",
    required: true,
    name: "photos",
    value: "all",
    form: "photo-preferences",
    ids: {
      root: "photo-choice",
      control: "photo-control",
      label: "photo-label",
      hiddenInput: "photo-input",
    },
  },
  render: function PhotoPreferences(args) {
    const [checked, setChecked] = useState(args.defaultChecked ?? false);
    const [saved, setSaved] = useState(false);
    return (
      <div style={{ display: "grid", justifyItems: "start", gap: "var(--metro-target-gap)" }}>
        <Checkbox
          {...args}
          checked={checked}
          onCheckedChange={(next) => {
            setChecked(next);
            args.onCheckedChange?.(next);
          }}
        />
        <form
          aria-label="Photo preferences"
          id="photo-preferences"
          onSubmit={(event) => {
            event.preventDefault();
            setSaved(true);
          }}
          onReset={() => setSaved(false)}
          className="sb-metro-actions"
        >
          <Button type="submit" variant="accent">
            Save preferences
          </Button>
          <Button type="reset">Reset preferences</Button>
        </form>
        <output form="photo-preferences">{saved ? "Photo preferences saved" : null}</output>
      </div>
    );
  },
  play: async ({ args, canvas, userEvent }) => {
    const box = canvas.getByRole("checkbox", { name: "Include all photos" });
    const form = canvas.getByRole<HTMLFormElement>("form", { name: "Photo preferences" });
    const status = canvas.getByRole("status");
    await expect(box).toBePartiallyChecked();
    await expect(box).toHaveAttribute("id", "photo-control");
    await expect(box).toHaveAttribute("aria-labelledby", "photo-label");
    await expect(form.elements.namedItem("photo-input")).toBeInstanceOf(HTMLInputElement);
    await expect(new FormData(form).has("photos")).toBe(false);
    await userEvent.click(canvas.getByRole("button", { name: "Save preferences" }));
    await expect(status).toBeEmptyDOMElement();
    await expect(box).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(box).toBeChecked();
    await expect(args.onCheckedChange).toHaveBeenCalledOnce();
    await expect(args.onCheckedChange).toHaveBeenCalledWith(true);
    await userEvent.keyboard("{Enter}");
    await expect(status).toHaveTextContent("Photo preferences saved");
    await expect(new FormData(form).get("photos")).toBe("all");
    await userEvent.click(canvas.getByRole("button", { name: "Reset preferences" }));
    await waitFor(() => expect(box).toBePartiallyChecked());
    await expect(status).toBeEmptyDOMElement();
    await expect(args.onCheckedChange).toHaveBeenNthCalledWith(2, "indeterminate");
    await expect(new FormData(form).has("photos")).toBe(false);
  },
};
