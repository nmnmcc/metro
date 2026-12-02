import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { IconButton } from "./icon-button.js";

const meta = {
  title: "Controls/Buttons/IconButton",
  component: IconButton,
  args: { icon: "add", label: "Add album", onClick: fn() },
  parameters: { layout: "padded" },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A icon in a round outline with a 48 px input area; the label is its accessible name. */
export const Default: Story = {
  render: (args) => (
    <div style={{ display: "inline-flex" }}>
      <IconButton {...args} />
    </div>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Add album" });
    const box = button.getBoundingClientRect();
    await expect(box.width).toBeGreaterThanOrEqual(48);
    await expect(box.height).toBeGreaterThanOrEqual(48);
    await expect(button.getAnimations({ subtree: true })).toHaveLength(0);
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await expect(args.onClick).toHaveBeenCalledTimes(2);
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(3);
  },
};

/** With its label shown under the icon, as on an app bar. */
export const Labeled: Story = {
  args: { showLabel: true, icon: "share", label: "Share" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Share")).toBeVisible();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Add album" });
    await expect(button).toBeDisabled();
    await userEvent.click(button);
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

const submit = fn();

/** A temporarily unavailable action can keep keyboard focus and must never submit. */
export const FocusableWhenDisabled: Story = {
  args: { "aria-disabled": true, type: "submit" },
  render: (args) => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <IconButton {...args} />
    </form>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Add album" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Enter} ");
    await userEvent.click(button);
    await expect(args.onClick).not.toHaveBeenCalled();
    await expect(submit).not.toHaveBeenCalled();
  },
};

/** The icon keeps its contrast when a selected action is hovered. */
export const Selected: Story = {
  args: { icon: "favorite", label: "Favorite", "aria-pressed": true },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Favorite", pressed: true });
    const glyph = button.querySelector(".metro-icon-button-glyph");
    if (!glyph) throw new Error("Missing the IconButton glyph");
    const fill = getComputedStyle(glyph).backgroundColor;
    const browser = await import("vitest/browser").catch(() => null);
    if (browser && matchMedia("(hover: hover)").matches) {
      await browser.page.getByRole("button", { name: "Favorite" }).hover();
      await expect(getComputedStyle(glyph).backgroundColor).toBe(fill);
    }
  },
};

export const DisabledSelected: Story = {
  args: { icon: "favorite", label: "Favorite", "aria-pressed": true, "aria-disabled": true },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Favorite", pressed: true });
    const glyph = button.querySelector(".metro-icon-button-glyph");
    if (!glyph) throw new Error("Missing the IconButton glyph");
    const disabled = getComputedStyle(button).color;
    await expect(getComputedStyle(glyph).backgroundColor).toBe(disabled);
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter} ");
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

/** Long translations wrap inside their control, even on a narrow phone. */
export const LongLabel: Story = {
  args: { icon: "share", label: "Gemeinschaftsfotoarchivverwaltungsberechtigungen", showLabel: true },
  parameters: { platform: "phone" },
  play: async ({ args, canvas }) => {
    const label = canvas.getByText(args.label);
    const button = canvas.getByRole("button", { name: args.label });
    await expect(label.scrollWidth).toBe(label.clientWidth);
    await expect(label.getBoundingClientRect().bottom).toBeLessThan(button.getBoundingClientRect().bottom);
  },
};
