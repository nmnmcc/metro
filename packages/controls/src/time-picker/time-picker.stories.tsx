import type { Meta, StoryObj } from "@storybook/react-vite";
import { useActionState } from "react";
import { expect, fn, isMockFunction, userEvent, waitFor, within } from "storybook/test";
import { Temporal } from "temporal-polyfill";

import { Button } from "../button/button.js";
import { TimePicker } from "./time-picker.js";

const time = (value: string): Temporal.PlainTime => Temporal.PlainTime.from(value);
/** Temporal values have no enumerable fields, so compare their ISO strings. */
const lastValue = (spy: unknown): string => {
  if (!isMockFunction(spy)) throw new Error("Expected a spy.");
  return String(spy.mock.lastCall?.[0]);
};
/** The element at `index`, failing the test when it is missing. */
const at = (elements: readonly HTMLElement[], index: number): HTMLElement => {
  const element = elements.at(index);
  if (!element) throw new Error(`Expected an element at ${index}.`);
  return element;
};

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
    const hour = at(fields, 0);
    const period = at(fields, 2);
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
    await waitFor(() => expect(hour).toHaveFocus());
  },
};

/** 24-hour clock with a 15-minute step: minutes 00, 15, 30, 45 and no day period. */
export const TwentyFourHourStep: Story = {
  args: { hourCycle: "h23", minuteStep: 15, defaultValue: time("18:52") },
  play: async ({ canvas }) => {
    const fields = within(canvas.getByRole("group", { name: "Alarm" })).getAllByRole("combobox");
    await expect(fields.map((field) => field.textContent)).toEqual(["18", "45"]);
    await userEvent.click(at(fields, 1));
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

/** Arabic: right-to-left with the translated day period. */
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
    await userEvent.click(at(fields, 0));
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
    const fields = within(canvas.getByRole("group")).getAllByRole("combobox");
    await Promise.all(fields.map((field) => expect(field).toHaveAttribute("aria-disabled", "true")));
  },
};

/** Phone: the CHOOSE TIME page with looping hour and minute wheels and a day-period wheel. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ args, canvas }) => {
    const field = canvas.getByRole("combobox", { name: /Alarm/u });
    await expect(field).toHaveTextContent("9:41 AM");
    await userEvent.click(field);
    const dialog = await within(document.body).findByRole("dialog", {
      name: "CHOOSE TIME",
    });
    const wheels = within(dialog).getAllByRole("listbox");
    await expect(wheels.map((wheel) => wheel.getAttribute("aria-label"))).toEqual(["hour", "minute", "AM/PM"]);
    const hour = at(wheels, 0);
    const minute = at(wheels, 1);
    const period = at(wheels, 2);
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
    await expect(field).toHaveFocus();
  },
};

/** Phone, 24-hour clock: two wheels. The bottom bar can reveal its labels. */
export const Phone24Hour: Story = {
  args: { hourCycle: "h23", locale: "en-GB", defaultValue: time("23:59") },
  parameters: { platform: "phone" },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: /Alarm/u }));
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
/** Reads the submitted alarm time for `useActionState`. */
const savedAlarm = (_: string, data: FormData): string => {
  const alarm = data.get("alarm");
  return typeof alarm === "string" ? alarm : "";
};

export const InAForm: Story = {
  render: function Render() {
    const [saved, save] = useActionState(savedAlarm, "");
    return (
      <form action={save} className="sb-metro-stack" style={{ justifyItems: "start" }}>
        <TimePicker label="Wake up" name="alarm" defaultValue={time("06:30")} locale="en-US" />
        <Button type="submit">Save</Button>
        <output>{saved && `Saved ${saved}`}</output>
      </form>
    );
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(await canvas.findByText("Saved 06:30")).toBeInTheDocument();
  },
};

/** The minute grid starts at the top of each hour, even when the range starts between offered times. */
export const OffGridBoundsInAForm: Story = {
  args: {
    hourCycle: "h23",
    min: time("09:07"),
    max: time("11:34"),
    minuteStep: 15,
    defaultValue: time("09:18"),
    name: "alarm",
  },
  render: function Render(args) {
    const [saved, save] = useActionState(savedAlarm, "");
    return (
      <form action={save} className="sb-metro-stack" style={{ justifyItems: "start" }}>
        <TimePicker {...args} />
        <Button type="submit">Save time</Button>
        <output>{saved}</output>
      </form>
    );
  },
  play: async ({ canvas }) => {
    const minute = canvas.getByRole("combobox", { name: "minute" });
    await expect(minute).toHaveTextContent("15");
    await userEvent.click(minute);
    const list = await within(document.body).findByRole("listbox", { name: "minute" });
    await expect(within(list).queryByRole("option", { name: "00" })).toBeNull();
    await userEvent.click(within(list).getByRole("option", { name: "30" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save time" }));
    await expect(await canvas.findByText("09:30")).toHaveRole("status");
    await waitFor(() => expect(minute).toHaveTextContent("15"));
  },
};

/** A narrow range that falls between steps still presents one time within the bounds. */
export const BetweenSteps: Story = {
  args: { hourCycle: "h23", min: time("09:07"), max: time("09:12"), minuteStep: 15, value: time("10:00") },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole("combobox", { name: "hour" })).toHaveTextContent("9");
    const minute = canvas.getByRole("combobox", { name: "minute" });
    await expect(minute).toHaveTextContent("07");
    await userEvent.click(minute);
    const list = await within(document.body).findByRole("listbox", { name: "minute" });
    await expect(
      within(list)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["07"]);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(minute).toHaveFocus());
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

/** A failed required submission focuses the phone field; only Done commits its draft. */
export const PhoneRequired: Story = {
  args: {
    id: "quiet-hours-start",
    label: undefined,
    "aria-labelledby": "quiet-hours-label",
    defaultValue: null,
    required: true,
    name: "alarm",
    hourCycle: "h23",
    min: time("09:15"),
    max: time("09:45"),
    minuteStep: 15,
  },
  parameters: { platform: "phone" },
  render: (args) => (
    <form className="sb-metro-stack" onSubmit={(event) => event.preventDefault()}>
      <div>
        <span id="quiet-hours-label">Quiet hours start</span>
        <TimePicker {...args} />
      </div>
      <Button type="submit" style={{ justifySelf: "start" }}>
        Save
      </Button>
    </form>
  ),
  play: async ({ args, canvas }) => {
    const field = canvas.getByRole("combobox", { name: /Quiet hours start/u });
    const withinPage = within(document.body);
    await expect(field).toHaveAttribute("aria-required", "true");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(field).toHaveFocus();
    await expect(field).toHaveAttribute("aria-invalid", "true");

    await userEvent.keyboard("{Enter}");
    const page = await withinPage.findByRole("dialog", { name: "CHOOSE TIME" });
    await expect(field).toHaveAttribute("aria-controls", page.id);
    await expect(within(page).getByRole("listbox", { name: "hour" })).toHaveFocus();
    within(page).getByRole("listbox", { name: "minute" }).focus();
    await userEvent.keyboard("{End}{Escape}");
    await waitFor(() => expect(withinPage.queryByRole("dialog")).toBeNull());
    await expect(field).toHaveFocus();
    await expect(args.onValueChange).not.toHaveBeenCalled();
    await expect(field).toHaveAttribute("aria-invalid", "true");

    await userEvent.keyboard("{Enter}");
    const reopened = await withinPage.findByRole("dialog", { name: "CHOOSE TIME" });
    within(reopened).getByRole("listbox", { name: "minute" }).focus();
    await userEvent.keyboard("{Home}");
    await userEvent.click(within(reopened).getByRole("button", { name: "done" }));
    await waitFor(() => expect(withinPage.queryByRole("dialog")).toBeNull());
    await expect(lastValue(args.onValueChange)).toBe("09:15:00");
    await expect(field).toHaveAccessibleName("Quiet hours start");
    await expect(field).toHaveTextContent("09:15");
    await expect(field).not.toHaveAttribute("aria-invalid");
    await expect(field).toHaveFocus();
  },
};
