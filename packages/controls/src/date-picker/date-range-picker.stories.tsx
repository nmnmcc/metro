import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, isMockFunction, userEvent, within } from "storybook/test";
import { Temporal } from "temporal-polyfill";

import { DateRangePicker } from "./date-range-picker.js";

const date = (value: string): Temporal.PlainDate => Temporal.PlainDate.from(value);

const meta = {
  title: "Controls/Pickers/DateRangePicker",
  component: DateRangePicker,
  args: {
    label: "Travel dates",
    startLabel: "Depart",
    endLabel: "Return",
    defaultValue: { start: date("2026-03-05"), end: date("2026-03-08") },
    min: date("2026-01-01"),
    max: date("2027-12-31"),
    locale: "en-US",
    onValueChange: fn(),
  },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Two linked date pickers for a start and an end. The end never comes before the start, and moving the start past the end carries the end along so the trip keeps its length.",
      },
    },
  },
} satisfies Meta<typeof DateRangePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

const lastRange = (spy: unknown): string => {
  if (!isMockFunction(spy)) throw new Error("Expected a spy.");
  const range: unknown = spy.mock.lastCall?.[0];
  if (typeof range !== "object" || range === null || !("start" in range) || !("end" in range)) return "";
  return `${String(range.start)}/${String(range.end)}`;
};

/** Moving the departure past the return carries the return along and keeps the three nights. */
export const Linked: Story = {
  play: async ({ args, canvas }) => {
    const pair = canvas.getByRole("group", { name: "Travel dates" });
    const depart = within(pair).getByRole("group", { name: "Depart" });
    const back = within(pair).getByRole("group", { name: "Return" });
    const departMonth = within(depart).getAllByRole("combobox").at(0);
    if (!departMonth) throw new Error("The depart picker has no month field.");
    departMonth.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(lastRange(args.onValueChange)).toBe("2026-04-05/2026-04-08");
    await expect(within(back).getAllByRole("combobox")[0]).toHaveTextContent("April");
  },
};

/** A hotel stay needs at least one night, so the check-out picker starts the day after check-in. */
export const MinimumStay: Story = {
  args: {
    label: "Stay",
    startLabel: "Check-in",
    endLabel: "Check-out",
    minLength: 1,
    defaultValue: { start: date("2026-03-05"), end: date("2026-03-06") },
  },
  play: async ({ canvas }) => {
    const checkOut = canvas.getByRole("group", { name: "Check-out" });
    const day = within(checkOut).getAllByRole("combobox").at(1);
    if (!day) throw new Error("The check-out picker has no day field.");
    await userEvent.click(day);
    const days = await within(document.body).findByRole("listbox", { name: "day" });
    await expect(within(days).queryByRole("option", { name: "5" })).toBeNull();
    await userEvent.keyboard("{Escape}");
  },
};

/** A one-way trip turns off only the return picker. */
export const EndDisabled: Story = {
  args: { endDisabled: true },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
};
