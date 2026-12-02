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

const cellSize = (wheel: HTMLElement): number =>
  Number(getComputedStyle(wheel).getPropertyValue("--metro-wheel-picker-cell").trim().replace(/px$/u, ""));

function sendTouch(
  wheel: HTMLElement,
  type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel",
  pointerId: number,
  clientY: number,
  timeStamp = performance.now(),
): void {
  const bounds = wheel.getBoundingClientRect();
  const event = new PointerEvent(type, {
    bubbles: true,
    clientX: bounds.left + bounds.width / 2,
    clientY,
    pointerId,
    pointerType: "touch",
    isPrimary: true,
  });
  Object.defineProperty(event, "timeStamp", { value: timeStamp });
  wheel.dispatchEvent(event);
}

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
    await waitFor(() => {
      const label = wheel.querySelector("[data-selected] .metro-wheel-picker-label");
      expect(label).toHaveTextContent("September");
      const tile = label?.parentElement;
      if (!label || !tile) throw new Error("The selected tile is missing");
      const text = document.createRange();
      text.selectNodeContents(label);
      const bounds = tile.getBoundingClientRect();
      for (const line of text.getClientRects()) {
        expect(line.left).toBeGreaterThanOrEqual(bounds.left);
        expect(line.right).toBeLessThanOrEqual(bounds.right);
        expect(line.top).toBeGreaterThanOrEqual(bounds.top);
        expect(line.bottom).toBeLessThanOrEqual(bounds.bottom);
      }
    });
    await userEvent.keyboard("{End}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("December");
    await waitFor(() => expect(wheel.querySelector("[data-selected]")).toHaveAccessibleName("December"));
    await expect(active(wheel)).toHaveAttribute("aria-selected", "true");
    canvas.getByRole("option", { name: "January" }).click();
    await expect(args.onValueChange).toHaveBeenLastCalledWith("January");
    await expect(active(wheel)).toHaveAccessibleName("January");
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

export const SingleValue: Story = {
  args: { items: ["March"], defaultExpanded: true },
  play: async ({ args, canvas }) => {
    const wheel = canvas.getByRole("listbox", { name: "Month" });
    await expect(wheel.querySelectorAll(".metro-wheel-picker-cell")).toHaveLength(1);
    wheel.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowUp}");
    await expect(args.onValueChange).not.toHaveBeenCalled();
    await expect(active(wheel)).toHaveAccessibleName("March");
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
    const cell = cellSize(wheel);
    await expect(cell).toBeGreaterThan(0);
    const y = box.top + box.height / 2;
    // Tap: expand.
    sendTouch(wheel, "pointerdown", 1, y);
    sendTouch(wheel, "pointerup", 1, y);
    await waitFor(() => expect(wheel).toHaveAttribute("data-expanded"));
    await expect(args.onExpandedChange).toHaveBeenLastCalledWith(true);
    // Move by two cells and hold before releasing, so no momentum is carried from the movement.
    const now = performance.now();
    sendTouch(wheel, "pointerdown", 2, y, now);
    sendTouch(wheel, "pointermove", 2, y - cell, now + 40);
    sendTouch(wheel, "pointermove", 2, y - 2 * cell, now + 80);
    sendTouch(wheel, "pointerup", 2, y - 2 * cell, now + 250);
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(32));
    await waitFor(() => expect(wheel.querySelector("[data-selected]")).toHaveAccessibleName("32"));
    // Tap the selected cell: collapse.
    sendTouch(wheel, "pointerdown", 3, y);
    sendTouch(wheel, "pointerup", 3, y);
    await waitFor(() => expect(wheel).not.toHaveAttribute("data-expanded"));
  },
};

/** Tapping a neighbor selects it; several wheels share one expanded state like the date page. */
export const Group: Story = {
  render: function GroupedWheels() {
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
    hour.closest<HTMLElement>(".sb-metro")?.focus();
    await userEvent.tab();
    await expect(hour).toHaveFocus();
    await waitFor(() => expect(hour).toHaveAttribute("data-expanded"));
    await userEvent.tab();
    await waitFor(() => expect(minute).toHaveAttribute("data-expanded"));
    await expect(hour).not.toHaveAttribute("data-expanded");
    // Click the cell just below the selection line.
    const box = minute.getBoundingClientRect();
    const cell = cellSize(minute);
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

/** New input interrupts pending motion and the wheel returns to its selection after a canceled touch. */
export const InterruptedInput: Story = {
  args: { defaultExpanded: true },
  globals: { locale: "ar" },
  play: async ({ args, canvas }) => {
    const wheel = canvas.getByRole("listbox", { name: "Month" });
    const bounds = wheel.getBoundingClientRect();
    const y = bounds.top + bounds.height / 2;
    const cell = cellSize(wheel);
    const scroll = (deltaY: number): void => {
      wheel.dispatchEvent(new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true }));
    };
    await expect(wheel.getAnimations()).toHaveLength(0);
    await expect(wheel.querySelector("[data-selected]")).toHaveAccessibleName("March");
    const horizontal = new WheelEvent("wheel", { deltaX: 30, bubbles: true, cancelable: true });
    await expect(wheel.dispatchEvent(horizontal)).toBe(true);
    wheel.focus();

    scroll(19);
    await userEvent.keyboard("{End}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("December");
    sendTouch(wheel, "pointerdown", 1, y);
    sendTouch(wheel, "pointercancel", 1, y);
    await waitFor(() => expect(wheel.querySelector("[data-selected]")).toHaveAccessibleName("December"));
    await expect(active(wheel)).toHaveAccessibleName("December");

    scroll(-19);
    sendTouch(wheel, "pointerdown", 2, y);
    sendTouch(wheel, "pointermove", 2, y + cell * 1.5);
    sendTouch(wheel, "pointercancel", 2, y + cell * 1.5);
    await waitFor(() => expect(wheel.querySelector("[data-selected]")).toHaveAccessibleName("December"));
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);

    await userEvent.keyboard("{Home}");
    sendTouch(wheel, "pointerdown", 3, y);
    sendTouch(wheel, "pointerup", 3, y);
    await waitFor(() => expect(wheel).not.toHaveAttribute("data-expanded"));
    await expect(wheel.querySelector("[data-selected]")).toHaveAccessibleName("January");
    await expect(active(wheel)).toHaveAccessibleName("January");

    sendTouch(wheel, "pointerdown", 4, y);
    sendTouch(wheel, "pointerup", 4, bounds.top - 1);
    await expect(wheel).not.toHaveAttribute("data-expanded");
  },
};

/** The owner can decline a selection request, or move the wheel by updating its value. */
export const Controlled: Story = {
  args: { defaultExpanded: true },
  render: function ControlledWheel(args) {
    const [value, setValue] = useState("March");
    return (
      <>
        <WheelPicker {...args} value={value} />
        <button type="button" style={{ alignSelf: "center" }} onClick={() => setValue("August")}>
          Set August
        </button>
      </>
    );
  },
  play: async ({ args, canvas }) => {
    const wheel = canvas.getByRole("listbox", { name: "Month" });
    wheel.focus();
    await userEvent.keyboard("{End}{ArrowUp}");
    await expect(args.onValueChange).toHaveBeenNthCalledWith(1, "December");
    await expect(args.onValueChange).toHaveBeenNthCalledWith(2, "February");
    await expect(active(wheel)).toHaveAccessibleName("March");
    await waitFor(() => expect(wheel.querySelector("[data-selected]")).toHaveAccessibleName("March"));

    const bounds = wheel.getBoundingClientRect();
    const y = bounds.top + bounds.height / 2;
    const dragEnd = y - cellSize(wheel) * 2;
    const now = performance.now();
    sendTouch(wheel, "pointerdown", 1, y, now);
    sendTouch(wheel, "pointermove", 1, dragEnd, now + 40);
    await userEvent.click(canvas.getByRole("button", { name: "Set August" }));
    sendTouch(wheel, "pointerup", 1, dragEnd, now + 250);
    await waitFor(() => expect(wheel.querySelector("[data-selected]")).toHaveAccessibleName("August"));
    await expect(active(wheel)).toHaveAccessibleName("August");
    await expect(args.onValueChange).toHaveBeenCalledTimes(2);
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ args, canvas }) => {
    const wheel = canvas.getByRole("listbox", { name: "Month" });
    await expect(wheel).toHaveAttribute("aria-disabled", "true");
    await expect(wheel).toHaveAttribute("tabindex", "-1");
    const wheelEvent = new WheelEvent("wheel", { deltaY: 60, bubbles: true, cancelable: true });
    await expect(wheel.dispatchEvent(wheelEvent)).toBe(true);
    await expect(wheel).not.toHaveAttribute("data-expanded");
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};
