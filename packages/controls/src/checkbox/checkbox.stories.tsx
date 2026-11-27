import { createAgent } from "@ui-sdk/react/agent";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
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
    await expect(args.onCheckedChange).toHaveBeenCalledWith(expect.objectContaining({ checked: true }));
    await userEvent.keyboard(" ");
    await expect(box).not.toBeChecked();
  },
};

export const Checked: Story = {
  args: { defaultChecked: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox", { name: "Include videos" })).toBeChecked();
  },
};

/** The mixed state of a parent whose items are only partly selected (METRO.md §6.1). */
export const Indeterminate: Story = {
  args: { label: "All photos", defaultChecked: "indeterminate" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox", { name: "All photos" })).toBePartiallyChecked();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox", { name: "Include videos" })).toBeDisabled();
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
