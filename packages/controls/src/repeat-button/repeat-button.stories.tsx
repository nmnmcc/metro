import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, isMockFunction, waitFor } from "storybook/test";
import { IconButton } from "../icon-button/icon-button.js";
import { RepeatButton } from "./repeat-button.js";
import { usePressRepeat } from "./use-press-repeat.js";

/** Number of calls recorded by a Storybook `fn()` spy. */
const calls = (spy: unknown): number => (isMockFunction(spy) ? spy.mock.calls.length : 0);

const meta = {
  title: "Controls/Buttons/RepeatButton",
  component: RepeatButton,
  args: { children: "Zoom in", delay: 250, interval: 50, onRepeat: fn() },
  parameters: { layout: "padded" },
} satisfies Meta<typeof RepeatButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Acts on press, then keeps repeating while the pointer stays down; stops on release. */
export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Zoom in" });
    await userEvent.pointer({ keys: "[MouseLeft>]", target: button });
    await expect(args.onRepeat).toHaveBeenCalledWith(1);
    await expect(button).toHaveAttribute("data-pressed", "true");
    await waitFor(() => expect(args.onRepeat).toHaveBeenCalledWith(4), { timeout: 2000 });
    await userEvent.pointer({ keys: "[/MouseLeft]", target: button });
    await expect(button).not.toHaveAttribute("data-pressed");
    const count = calls(args.onRepeat);
    await new Promise((resolve) => {
      setTimeout(resolve, 150);
    });
    await expect(args.onRepeat).toHaveBeenCalledTimes(count);
  },
};

/** Holding Space repeats too; the native click is not added on release. */
export const Keyboard: Story = {
  play: async ({ args, canvas, userEvent }) => {
    canvas.getByRole("button", { name: "Zoom in" }).focus();
    await userEvent.keyboard("[Space>]");
    await waitFor(() => expect(args.onRepeat).toHaveBeenCalledWith(3), { timeout: 2000 });
    await userEvent.keyboard("[/Space]");
    const count = calls(args.onRepeat);
    await new Promise((resolve) => {
      setTimeout(resolve, 150);
    });
    await expect(args.onRepeat).toHaveBeenCalledTimes(count);
  },
};

/** A click with no press behind it (assistive technology) counts once. */
export const ProgrammaticClick: Story = {
  play: async ({ args, canvas }) => {
    canvas.getByRole("button", { name: "Zoom in" }).click();
    await expect(args.onRepeat).toHaveBeenCalledOnce();
  },
};

/** `usePressRepeat` adds the behavior to any button, such as an icon button stepper. */
export const Hook: Story = {
  render: function Render() {
    const [value, setValue] = useState(5);
    const down = usePressRepeat({ onRepeat: () => setValue((current) => Math.max(0, current - 1)), interval: 50 });
    const up = usePressRepeat({ onRepeat: () => setValue((current) => current + 1), interval: 50 });
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
        <IconButton icon="minus" label="Fewer copies" {...down.handlers} />
        <output aria-live="polite" data-testid="copies">
          {value}
        </output>
        <IconButton icon="add" label="More copies" {...up.handlers} />
      </div>
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More copies" }));
    await expect(canvas.getByTestId("copies")).toHaveTextContent("6");
    await userEvent.click(canvas.getByRole("button", { name: "Fewer copies" }));
    await expect(canvas.getByTestId("copies")).toHaveTextContent("5");
  },
};
