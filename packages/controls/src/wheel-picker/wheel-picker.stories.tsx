import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { numberRange, WheelPicker } from "./wheel-picker.js";

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const meta = {
  title: "Controls/Pickers/WheelPicker",
  component: WheelPicker,
  args: {
    items: months,
    defaultValue: "March",
    "aria-label": "Month",
    onValueChange: fn(),
    onExpandedChange: fn(),
  },
  parameters: { platform: "phone", layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          gap: "0.5rem",
          blockSize: "28rem",
          paddingBlock: "1rem",
        }}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof WheelPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

const active = (wheel: HTMLElement): HTMLElement | null =>
  document.getElementById(wheel.getAttribute("aria-activedescendant") ?? "");

/** A looping wheel: Up from January wraps to December. Typing jumps to a matching value. */
export const Looping: Story = {
  play: async ({ args, canvas }) => {
    const wheel = canvas.getByRole("listbox", { name: "Month" });
    await expect(active(wheel)).toHaveAccessibleName("March");
    wheel.focus();
    await userEvent.keyboard("{Home}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("January");
    await userEvent.keyboard("{ArrowUp}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("December");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("February");
    await userEvent.keyboard("s");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("September");
    await userEvent.keyboard("{End}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("December");
    await waitFor(() => expect(wheel.querySelector("[data-selected]")).toHaveAccessibleName("December"));
    await expect(active(wheel)).toHaveAttribute("aria-selected", "true");
  },
};

/** A bounded wheel stops at its ends (years, day periods). */
export const Bounded: Story = {
  args: {
    items: numberRange(2020, 2030),
    defaultValue: 2021,
    loop: false,
    "aria-label": "Year",
  },
  play: async ({ args, canvas }) => {
    const wheel = canvas.getByRole("listbox", { name: "Year" });
    wheel.focus();
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(2020);
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{PageDown}");
    await waitFor(() => expect(Number(active(wheel)?.getAttribute("aria-posinset"))).toBeGreaterThan(1));
    await userEvent.keyboard("{End}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(2030);
    await waitFor(() => expect(wheel.getAnimations()).toHaveLength(0));
  },
};

/** Touch: a tap expands the wheel, a drag follows the finger and settles on the nearest value. */
export const Drag: Story = {
  args: {
    items: numberRange(0, 59),
    defaultValue: 30,
    "aria-label": "Minute",
    getLabel: (item: unknown) => String(item).padStart(2, "0"),
  },
  play: async ({ args, canvas }) => {
    const wheel = canvas.getByRole("listbox", { name: "Minute" });
    const box = wheel.getBoundingClientRect();
    const cell = Number.parseFloat(getComputedStyle(wheel).getPropertyValue("--metro-wheel-picker-cell"));
    await expect(cell).toBeGreaterThan(0);
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    // Tap: expand.
    wheel.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        clientX: x,
        clientY: y,
        pointerId: 1,
        pointerType: "touch",
        isPrimary: true,
      }),
    );
    wheel.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        clientX: x,
        clientY: y,
        pointerId: 1,
        pointerType: "touch",
        isPrimary: true,
      }),
    );
    await waitFor(() => expect(wheel).toHaveAttribute("data-expanded"));
    await expect(args.onExpandedChange).toHaveBeenLastCalledWith(true);
    // Slow drag up by two cells (no flick): settles two values later.
    const steps = 10;
    wheel.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        clientX: x,
        clientY: y,
        pointerId: 2,
        pointerType: "touch",
        isPrimary: true,
      }),
    );
    for (let step = 1; step <= steps; step++) {
      wheel.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          clientX: x,
          clientY: y - (2 * cell * step) / steps,
          pointerId: 2,
          pointerType: "touch",
          isPrimary: true,
        }),
      );
    }
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    wheel.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        clientX: x,
        clientY: y - 2 * cell,
        pointerId: 2,
        pointerType: "touch",
        isPrimary: true,
      }),
    );
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(32));
    await waitFor(() => expect(wheel.querySelector("[data-selected]")).toHaveAccessibleName("32"));
    // Tap the selected cell: collapse.
    wheel.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        clientX: x,
        clientY: y,
        pointerId: 3,
        pointerType: "touch",
        isPrimary: true,
      }),
    );
    wheel.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        clientX: x,
        clientY: y,
        pointerId: 3,
        pointerType: "touch",
        isPrimary: true,
      }),
    );
    await waitFor(() => expect(wheel).not.toHaveAttribute("data-expanded"));
  },
};

/** Tapping a neighbor selects it; several wheels share one expanded state like the date page. */
export const Group: Story = {
  render: () => {
    const [expanded, setExpanded] = useState<string | null>(null);
    const [hour, setHour] = useState(9);
    const [minute, setMinute] = useState(41);
    return (
      <>
        <WheelPicker
          aria-label="Hour"
          items={numberRange(1, 12)}
          value={hour}
          onValueChange={setHour}
          expanded={expanded === "hour"}
          onExpandedChange={(next) => setExpanded(next ? "hour" : null)}
        />
        <WheelPicker
          aria-label="Minute"
          items={numberRange(0, 59)}
          getLabel={(item) => String(item).padStart(2, "0")}
          value={minute}
          onValueChange={setMinute}
          expanded={expanded === "minute"}
          onExpandedChange={(next) => setExpanded(next ? "minute" : null)}
        />
      </>
    );
  },
  play: async ({ canvas }) => {
    const hour = canvas.getByRole("listbox", { name: "Hour" });
    const minute = canvas.getByRole("listbox", { name: "Minute" });
    await userEvent.tab();
    await expect(hour).toHaveFocus();
    await waitFor(() => expect(hour).toHaveAttribute("data-expanded"));
    await userEvent.tab();
    await waitFor(() => expect(minute).toHaveAttribute("data-expanded"));
    await expect(hour).not.toHaveAttribute("data-expanded");
    // Click the cell just below the selection line.
    const box = minute.getBoundingClientRect();
    const cell = Number.parseFloat(getComputedStyle(minute).getPropertyValue("--metro-wheel-picker-cell"));
    await userEvent.pointer({
      keys: "[MouseLeft]",
      target: minute,
      coords: {
        clientX: box.left + box.width / 2,
        clientY: box.top + box.height / 2 + cell,
      },
    });
    await waitFor(() => expect(minute.querySelector("[data-selected]")).toHaveAccessibleName("42"));
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ args, canvas }) => {
    const wheel = canvas.getByRole("listbox", { name: "Month" });
    await expect(wheel).toHaveAttribute("aria-disabled", "true");
    await expect(wheel).toHaveAttribute("tabindex", "-1");
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};
