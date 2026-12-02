import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, isMockFunction, userEvent, waitFor, within } from "storybook/test";
import { Temporal } from "temporal-polyfill";

import { Button } from "../button/button.js";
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
          "Two linked date pickers for a start and an end. Moving the start past the end carries the end along and keeps the trip length when the dates fit within the bounds.",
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
  args: {
    endDisabled: true,
    required: true,
    minLength: 1,
    defaultValue: { start: date("2026-03-03"), end: date("2026-03-06") },
    min: date("2026-03-01"),
    max: date("2026-03-08"),
    startName: "depart",
    endName: "return",
  },
  render: (args) => (
    <form aria-label="One-way itinerary">
      <DateRangePicker {...args} />
    </form>
  ),
  play: async ({ args, canvas }) => {
    const form = canvas.getByRole<HTMLFormElement>("form", { name: "One-way itinerary" });
    const start = within(canvas.getByRole("group", { name: "Depart" })).getByRole("combobox", { name: "day" });
    const end = within(canvas.getByRole("group", { name: "Return" })).getByRole("combobox", { name: "day" });
    await expect(end).toHaveAttribute("aria-disabled", "true");
    start.focus();
    await userEvent.keyboard("{End}");
    await expect(lastRange(args.onValueChange)).toBe("2026-03-08/2026-03-08");
    await expect(form.checkValidity()).toBe(true);
    await expect(Array.from(new FormData(form))).toEqual([["depart", "2026-03-08"]]);
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
};

export const BoundedDefault: Story = {
  args: {
    defaultValue: undefined,
    min: date("2200-03-05"),
    max: date("2200-03-08"),
    minLength: 2,
  },
  play: async ({ canvas }) => {
    const start = canvas.getByRole("group", { name: "Depart" });
    const end = canvas.getByRole("group", { name: "Return" });
    await expect(within(start).getByRole("combobox", { name: "day" })).toHaveTextContent("5");
    await expect(within(start).getByRole("combobox", { name: "year" })).toHaveTextContent("2200");
    await expect(within(end).getByRole("combobox", { name: "day" })).toHaveTextContent("7");
  },
};

/** The range stays inside the last available dates and resets both fields together. */
export const FormReset: Story = {
  args: {
    defaultValue: { start: date("2026-03-03"), end: date("2026-03-06") },
    min: date("2026-03-01"),
    max: date("2026-03-08"),
    minLength: 1,
    startName: "depart",
    endName: "return",
    form: "reset-travel-dates",
  },
  render: (args) => (
    <>
      <DateRangePicker {...args} />
      <form id={args.form} aria-label="Itinerary">
        <Button type="reset">Reset dates</Button>
      </form>
    </>
  ),
  play: async ({ args, canvas }) => {
    const form = canvas.getByRole<HTMLFormElement>("form", { name: "Itinerary" });
    const start = within(canvas.getByRole("group", { name: "Depart" })).getByRole("combobox", { name: "day" });
    const end = within(canvas.getByRole("group", { name: "Return" })).getByRole("combobox", { name: "day" });
    start.focus();
    await userEvent.keyboard("{End}");
    await expect(lastRange(args.onValueChange)).toBe("2026-03-07/2026-03-08");
    await expect(Array.from(new FormData(form))).toEqual([
      ["depart", "2026-03-07"],
      ["return", "2026-03-08"],
    ]);
    await userEvent.click(canvas.getByRole("button", { name: "Reset dates" }));
    await waitFor(() => expect(start).toHaveTextContent("3"));
    await expect(end).toHaveTextContent("6");
    await expect(lastRange(args.onValueChange)).toBe("2026-03-03/2026-03-06");
    await expect(args.onValueChange).toHaveBeenCalledTimes(2);
  },
};

export const Required: Story = {
  args: {
    defaultValue: { start: null, end: null },
    required: true,
  },
  render: (args) => (
    <form onSubmit={(event) => event.preventDefault()}>
      <DateRangePicker {...args} />
      <Button type="submit">Save dates</Button>
    </form>
  ),
  play: async ({ canvas }) => {
    const start = within(canvas.getByRole("group", { name: "Depart" })).getByRole("combobox", { name: "month" });
    const end = within(canvas.getByRole("group", { name: "Return" })).getByRole("combobox", { name: "month" });
    const submit = canvas.getByRole("button", { name: "Save dates" });
    await userEvent.click(submit);
    await expect(start).toHaveFocus();
    await expect(start).toHaveAttribute("aria-invalid", "true");
    await expect(end).toHaveAttribute("aria-invalid", "true");
    await userEvent.keyboard("{Home}");
    await userEvent.click(submit);
    await expect(end).toHaveFocus();
  },
};
