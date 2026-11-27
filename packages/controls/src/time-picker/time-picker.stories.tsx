import type { Meta, StoryObj } from "@storybook/react-vite";
import { useActionState } from "react";
import type { Mock } from "storybook/test";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Temporal } from "temporal-polyfill";
import { TimePicker } from "./time-picker.js";

const time = (value: string): Temporal.PlainTime => Temporal.PlainTime.from(value);
/** Temporal values have no enumerable fields, so compare their ISO strings. */
const lastValue = (spy: unknown): string => String((spy as Mock).mock.lastCall?.[0]);

const meta = {
  title: "Controls/Pickers/TimePicker",
  component: TimePicker,
  args: {
    label: "Alarm",
    defaultValue: time("09:41"),
    locale: "en-US",
    onValueChange: fn(),
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof TimePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Desktop, 12-hour clock: hour, minute and day-period dropdowns. */
export const Dropdowns: Story = {
  play: async ({ args, canvas }) => {
    const fields = within(canvas.getByRole("group", { name: "Alarm" })).getAllByRole("combobox");
    await expect(fields.map((field) => field.textContent)).toEqual(["9", "41", "AM"]);
    const [hour, , period] = fields as [HTMLElement, HTMLElement, HTMLElement];
    period.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(lastValue(args.onValueChange)).toBe("21:41:00");
    await userEvent.click(hour);
    const hours = await within(document.body).findByRole("listbox", {
      name: "hour",
    });
    await expect(
      within(hours)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["12", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"]);
    await userEvent.click(within(hours).getByRole("option", { name: "12" }));
    await expect(lastValue(args.onValueChange)).toBe("12:41:00");
  },
};

/** 24-hour clock with a 15-minute step: minutes 00, 15, 30, 45 and no day period. */
export const TwentyFourHourStep: Story = {
  args: { hourCycle: "h23", minuteStep: 15, defaultValue: time("18:52") },
  play: async ({ canvas }) => {
    const fields = within(canvas.getByRole("group", { name: "Alarm" })).getAllByRole("combobox");
    await expect(fields.map((field) => field.textContent)).toEqual(["18", "45"]);
    await userEvent.click(fields[1] as HTMLElement);
    const minutes = await within(document.body).findByRole("listbox", {
      name: "minute",
    });
    await expect(
      within(minutes)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["00", "15", "30", "45"]);
    await userEvent.keyboard("{Escape}");
  },
};

/** Traditional Chinese puts the day period first. */
export const TraditionalChinese: Story = {
  args: { label: "鬧鐘", locale: "zh-Hant", defaultValue: time("15:07") },
  play: async ({ canvas }) => {
    const fields = within(canvas.getByRole("group", { name: "鬧鐘" })).getAllByRole("combobox");
    await expect(fields.map((field) => field.textContent)).toEqual(["下午", "3", "07"]);
  },
};

/** Arabic: right-to-left with the localized day period. */
export const Arabic: Story = {
  args: { label: "المنبه", locale: "ar", defaultValue: time("15:07") },
  render: (args) => (
    <div dir="rtl">
      <TimePicker {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const fields = within(canvas.getByRole("group", { name: "المنبه" })).getAllByRole("combobox");
    await expect(fields.at(-1)).toHaveTextContent("م");
  },
};

/** A range: only office hours are offered. */
export const OfficeHours: Story = {
  args: {
    hourCycle: "h23",
    min: time("09:00"),
    max: time("17:30"),
    minuteStep: 30,
    defaultValue: time("07:00"),
  },
  play: async ({ canvas }) => {
    const fields = within(canvas.getByRole("group", { name: "Alarm" })).getAllByRole("combobox");
    await expect(fields.map((field) => field.textContent)).toEqual(["9", "00"]);
    await userEvent.click(fields[0] as HTMLElement);
    const hours = await within(document.body).findByRole("listbox", {
      name: "hour",
    });
    await expect(within(hours).getAllByRole("option")).toHaveLength(9);
    await userEvent.keyboard("{Escape}");
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    for (const field of within(canvas.getByRole("group")).getAllByRole("combobox")) {
      await expect(field).toHaveAttribute("aria-disabled", "true");
    }
  },
};

/** Phone: the CHOOSE TIME page with looping hour and minute wheels and a day-period wheel. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ args, canvas }) => {
    const field = canvas.getByRole("button", { name: /Alarm/ });
    await expect(field).toHaveTextContent("9:41 AM");
    await userEvent.click(field);
    const dialog = await within(document.body).findByRole("dialog", {
      name: "CHOOSE TIME",
    });
    const wheels = within(dialog).getAllByRole("listbox");
    await expect(wheels.map((wheel) => wheel.getAttribute("aria-label"))).toEqual(["hour", "minute", "AM/PM"]);
    const [hour, minute, period] = wheels as [HTMLElement, HTMLElement, HTMLElement];
    hour.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    minute.focus();
    await userEvent.keyboard("{ArrowDown}");
    period.focus();
    await userEvent.keyboard("{End}");
    await userEvent.click(within(dialog).getByRole("button", { name: "done" }));
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    // 9 → 12 (the hour wheel loops 9, 10, 11, 12 within the period), 41 → 42, AM → PM.
    await expect(lastValue(args.onValueChange)).toBe("12:42:00");
    await expect(field).toHaveTextContent("12:42 PM");
  },
};

/** Phone, 24-hour clock: two wheels. The bottom bar can reveal its labels. */
export const Phone24Hour: Story = {
  args: { hourCycle: "h23", locale: "en-GB", defaultValue: time("23:59") },
  parameters: { platform: "phone" },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Alarm/ }));
    const dialog = await within(document.body).findByRole("dialog", {
      name: "CHOOSE TIME",
    });
    const wheels = within(dialog).getAllByRole("listbox");
    await expect(wheels).toHaveLength(2);
    await userEvent.keyboard("{ArrowDown}");
    const more = within(dialog).getByRole("button", { name: "more" });
    await userEvent.click(more);
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await expect(within(dialog).getByText("done")).toBeVisible();
    await userEvent.click(within(dialog).getByRole("button", { name: "done" }));
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    await expect(lastValue(args.onValueChange)).toBe("00:59:00");
  },
};

/** Forms: submits `HH:mm` in 24-hour form. */
export const InAForm: Story = {
  render: () => {
    const [saved, save] = useActionState((_: string, data: FormData) => String(data.get("alarm") ?? ""), "");
    return (
      <form action={save} style={{ display: "grid", gap: "1rem", justifyItems: "start" }}>
        <TimePicker label="Wake up" name="alarm" defaultValue={time("06:30")} locale="en-US" />
        <button type="submit">Save</button>
        <output>{saved && `Saved ${saved}`}</output>
      </form>
    );
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(await canvas.findByText("Saved 06:30")).toBeInTheDocument();
  },
};
