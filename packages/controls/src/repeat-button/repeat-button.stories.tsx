import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { PointerEvent } from "react";
import { flushSync } from "react-dom";
import { expect, fireEvent, fn, isMockFunction, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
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
    await expect(button.getAnimations()).toHaveLength(0);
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
    const button = canvas.getByRole("button", { name: "Zoom in" });
    button.focus();
    const restingFill = getComputedStyle(button).backgroundColor;
    await userEvent.keyboard("[Space>]");
    await expect(button).toHaveAttribute("data-pressed", "true");
    await expect(getComputedStyle(button).backgroundColor).not.toBe(restingFill);
    await waitFor(() => expect(args.onRepeat).toHaveBeenCalledWith(3), { timeout: 2000 });
    await userEvent.keyboard("[/Space]");
    await expect(button).not.toHaveAttribute("data-pressed");
    const count = calls(args.onRepeat);
    await new Promise((resolve) => {
      setTimeout(resolve, 150);
    });
    await expect(args.onRepeat).toHaveBeenCalledTimes(count);
  },
};

/** A captured pointer pauses outside the target and only its own release ends the press. */
export const PointerInterruption: Story = {
  args: {
    onPointerUp: fn((event: PointerEvent<HTMLButtonElement>) => event.preventDefault()),
  },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button", { name: "Zoom in" });
    const rect = button.getBoundingClientRect();
    const pointer = {
      pointerId: 7,
      pointerType: "mouse",
      isPrimary: true,
      button: 0,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    };
    fireEvent.pointerDown(button, pointer);
    fireEvent.pointerMove(button, { ...pointer, clientY: rect.bottom + 20 });
    await waitFor(() => expect(button).not.toHaveAttribute("data-pressed"));
    const paused = calls(args.onRepeat);
    await new Promise((resolve) => {
      setTimeout(resolve, 350);
    });
    await expect(args.onRepeat).toHaveBeenCalledTimes(paused);
    fireEvent.pointerCancel(button, { ...pointer, pointerId: 8, isPrimary: false });
    fireEvent.pointerMove(button, pointer);
    await waitFor(() => expect(button).toHaveAttribute("data-pressed", "true"));
    await waitFor(() => expect(args.onRepeat).toHaveBeenCalledWith(paused + 1));
    fireEvent.pointerUp(button, pointer);
    await expect(args.onPointerUp).toHaveBeenCalledOnce();
    await waitFor(() => expect(button).not.toHaveAttribute("data-pressed"));
  },
};

/** The current activation key owns the hold, and losing window focus cancels it. */
export const KeyboardInterruption: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Zoom in" });
    button.focus();
    await userEvent.keyboard("[Enter>][Space]");
    await expect(button).toHaveAttribute("data-pressed", "true");
    await waitFor(() => expect(args.onRepeat).toHaveBeenCalledWith(2));
    fireEvent(window, new Event("blur"));
    await waitFor(() => expect(button).not.toHaveAttribute("data-pressed"));
    await userEvent.keyboard("[/Enter][Space]");
    await expect(args.onRepeat).toHaveBeenLastCalledWith(1);
  },
};

/** Disabling in a repeat callback retires its timer even when the control is rapidly re-enabled. */
export const DisableDuringPress: Story = {
  render: function Render(args) {
    const [stage, setStage] = useState<"start" | "disabled" | "restart">("start");
    return (
      <div className="sb-metro-actions">
        <RepeatButton
          {...args}
          disabled={stage === "disabled"}
          delay={stage === "restart" ? 1200 : 250}
          onRepeat={(count) => {
            args.onRepeat(count);
            if (stage === "start") flushSync(() => setStage("disabled"));
          }}
        />
        <Button onClick={() => setStage("restart")}>Restore repeating</Button>
      </div>
    );
  },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Zoom in" });
    await userEvent.click(button);
    await expect(button).toBeDisabled();
    await expect(button).not.toHaveAttribute("data-pressed");
    await userEvent.click(canvas.getByRole("button", { name: "Restore repeating" }));
    button.focus();
    await userEvent.keyboard("[Space>]");
    await new Promise((resolve) => {
      setTimeout(resolve, 350);
    });
    await expect(args.onRepeat).toHaveBeenCalledTimes(2);
    await expect(args.onRepeat).toHaveBeenLastCalledWith(1);
    await userEvent.keyboard("[/Space]");
  },
};

/** Disabled controls ignore activation, including when a form disables the whole fieldset. */
export const AriaDisabled: Story = {
  args: { "aria-disabled": true },
  render: (args) => (
    <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
      <RepeatButton {...args} />
      <fieldset disabled>
        <legend>Zoom unavailable</legend>
        <RepeatButton {...args} aria-disabled={undefined}>
          Zoom out
        </RepeatButton>
      </fieldset>
    </div>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Zoom in" });
    await userEvent.click(button);
    button.focus();
    await userEvent.keyboard("[Enter][Space]");
    button.click();
    await expect(button).toHaveFocus();
    await expect(button).not.toHaveAttribute("data-pressed");

    const field = canvas.getByRole("button", { name: "Zoom out" });
    await expect(field).toBeDisabled();
    const pointer = { pointerId: 9, isPrimary: true, button: 0, pointerType: "mouse" };
    fireEvent.pointerDown(field, pointer);
    fireEvent.pointerUp(field, pointer);
    await expect(args.onRepeat).not.toHaveBeenCalled();
  },
};

/** A click with no press behind it (assistive technology) counts once. */
export const ProgrammaticClick: Story = {
  play: async ({ args, canvas }) => {
    canvas.getByRole("button", { name: "Zoom in" }).click();
    await expect(args.onRepeat).toHaveBeenCalledOnce();
  },
};

/** A RepeatButton explicitly used as a form submitter activates the form once per key press. */
export const Submit: Story = {
  args: { type: "submit", delay: 10000 },
  render: function Render(args) {
    const [count, setCount] = useState(0);
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setCount((current) => current + 1);
        }}
      >
        <RepeatButton {...args} />
        <output>{count}</output>
      </form>
    );
  },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Zoom in" });
    const count = canvas.getByRole("status");
    button.focus();
    await userEvent.keyboard("[Enter]");
    await expect(count).toHaveTextContent("1");
    await userEvent.keyboard("[Space>]");
    await expect(count).toHaveTextContent("1");
    await userEvent.keyboard("[/Space]");
    await expect(count).toHaveTextContent("2");
    await expect(args.onRepeat).toHaveBeenCalledTimes(2);
  },
};

/** `usePressRepeat` adds the behavior to any button, such as an icon button stepper. */
export const Hook: Story = {
  render: function Render() {
    const [value, setValue] = useState(5);
    const down = usePressRepeat({ onRepeat: () => setValue((current) => Math.max(0, current - 1)), interval: 50 });
    const up = usePressRepeat({ onRepeat: () => setValue((current) => current + 1), interval: 50 });
    return (
      <div className="sb-metro-actions">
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
