import type { Meta, StoryObj } from "@storybook/react-vite";
import { createAgent } from "@ui-sdk/react/agent";
import type { MouseEvent } from "react";
import { expect, fn } from "storybook/test";

import { ToggleButton } from "./toggle-button.js";

const meta = {
  title: "Controls/Buttons/ToggleButton",
  component: ToggleButton,
  args: { children: "Shuffle", onPressedChange: fn() },
  parameters: { layout: "padded" },
} satisfies Meta<typeof ToggleButton>;

export default meta;
type Story = StoryObj<typeof meta>;
const agent = createAgent();

/** Pressing toggles the filled (accent) state, exposed as `aria-pressed`. */
export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Shuffle" });
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(button.getAnimations()).toHaveLength(0);
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(args.onPressedChange).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard(" ");
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(args.onPressedChange).toHaveBeenLastCalledWith(false);
    const entry = agent.snapshot().find((item) => !item.offPage && item.label === "Shuffle");
    await expect(entry?.component).toBe("toggle");
    await expect(entry?.actions).toContain("setPressed");
    const result = await agent.act({ steps: [{ ref: "Shuffle", action: "setPressed", args: [true] }] });
    await expect(result.ok, result.error?.message).toBe(true);
    await expect(button).toHaveAttribute("aria-pressed", "true");
  },
};

export const Pressed: Story = {
  args: { defaultPressed: true, children: "Repeat" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Repeat" })).toHaveAttribute("aria-pressed", "true");
  },
};

export const Disabled: Story = {
  args: { disabled: true, defaultPressed: true },
  render: (args) => (
    <div className="sb-metro-actions">
      <ToggleButton {...args} />
      <ToggleButton disabled>Repeat</ToggleButton>
    </div>
  ),
  play: async ({ args, canvas }) => {
    const pressed = canvas.getByRole("button", { name: "Shuffle" });
    const unpressed = canvas.getByRole("button", { name: "Repeat" });
    await expect(pressed).toBeDisabled();
    await expect(pressed).toHaveAttribute("aria-pressed", "true");
    await expect(pressed).toHaveStyle({ backgroundColor: getComputedStyle(unpressed).color });
    pressed.click();
    await expect(args.onPressedChange).not.toHaveBeenCalled();
  },
};

export const FocusableDisabled: Story = {
  args: { "aria-disabled": true, defaultPressed: true, type: "submit", onClick: fn() },
  render: (args) => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        event.currentTarget.dataset["submitted"] = "";
      }}
    >
      <ToggleButton {...args} />
    </form>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Shuffle" });
    await expect(button).not.toHaveAttribute("disabled");
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter} ");
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(args.onClick).not.toHaveBeenCalled();
    await expect(args.onPressedChange).not.toHaveBeenCalled();
    await expect(button.closest("form")).not.toHaveAttribute("data-submitted");
  },
};

export const Controlled: Story = {
  args: { pressed: false },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Shuffle" });
    await userEvent.click(button);
    await expect(args.onPressedChange).toHaveBeenCalledTimes(1);
    await expect(args.onPressedChange).toHaveBeenCalledWith(true);
    await expect(button).toHaveAttribute("aria-pressed", "false");
  },
};

export const CanceledClick: Story = {
  args: { onClick: fn((event: MouseEvent<HTMLButtonElement>) => event.preventDefault()) },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Shuffle" });
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
    await expect(args.onPressedChange).not.toHaveBeenCalled();
    await expect(button).toHaveAttribute("aria-pressed", "false");
  },
};

export const NativeSubmit: Story = {
  args: { type: "submit", name: "shuffle", value: "enabled" },
  render: (args) => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const shuffle = new FormData(event.currentTarget, event.nativeEvent.submitter).get("shuffle");
        if (typeof shuffle === "string") event.currentTarget.dataset["shuffle"] = shuffle;
      }}
    >
      <ToggleButton {...args} />
    </form>
  ),
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Shuffle" });
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button.closest("form")).toHaveAttribute("data-shuffle", "enabled");
  },
};
