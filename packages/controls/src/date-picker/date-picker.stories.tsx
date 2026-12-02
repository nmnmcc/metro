import { MetroProvider } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useActionState, useState } from "react";
import { expect, fn, isMockFunction, userEvent, waitFor, within } from "storybook/test";
import { Temporal } from "temporal-polyfill";

import { Button } from "../button/button.js";
import { DatePicker } from "./date-picker.js";

const date = (value: string): Temporal.PlainDate => Temporal.PlainDate.from(value);

const meta = {
  title: "Controls/Pickers/DatePicker",
  component: DatePicker,
  args: {
    label: "Date of birth",
    defaultValue: date("2024-01-31"),
    locale: "en-US",
    onValueChange: fn(),
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof DatePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

const page = (): HTMLElement => within(document.body).getByRole("dialog");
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
const fieldNames = (locale: string): string[] =>
  (["day", "month", "year"] as const).map(
    (field) => new Intl.DisplayNames(locale, { type: "dateTimeField" }).of(field) ?? field,
  );

/** Desktop: month, day and year dropdowns side by side, in the locale's order. */
export const Dropdowns: Story = {
  play: async ({ args, canvas }) => {
    const group = canvas.getByRole("group", { name: "Date of birth" });
    const fields = within(group).getAllByRole("combobox");
    await expect(fields.map((field) => field.getAttribute("aria-label"))).toEqual(["month", "day", "year"]);
    const month = at(fields, 0);
    const day = at(fields, 1);
    await expect(month).toHaveTextContent("January");
    // 31 January → February in a leap year gives 29 February.
    month.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(lastValue(args.onValueChange)).toBe("2024-02-29");
    await expect(day).toHaveTextContent("29");
    await userEvent.click(day);
    const days = await within(document.body).findByRole("listbox", {
      name: "day",
    });
    await expect(within(days).getAllByRole("option")).toHaveLength(29);
    await userEvent.click(within(days).getByRole("option", { name: "14" }));
    await expect(lastValue(args.onValueChange)).toBe("2024-02-14");
    await expect(day).toHaveFocus();
  },
};

/** Field order and names follow the locale: year-month-day in Traditional Chinese. */
export const TraditionalChinese: Story = {
  args: {
    label: "出生日期",
    locale: "zh-Hant",
    defaultValue: date("2026-03-05"),
  },
  play: async ({ canvas }) => {
    const fields = within(canvas.getByRole("group", { name: "出生日期" })).getAllByRole("combobox");
    await expect(fields.map((field) => field.textContent)).toEqual(["2026年", "3月", "5日"]);
  },
};

/** Arabic: right-to-left, day-month-year. */
export const Arabic: Story = {
  args: {
    label: "تاريخ الميلاد",
    locale: "ar",
    defaultValue: date("2026-03-05"),
  },
  render: (args) => (
    <div dir="rtl">
      <DatePicker {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const fields = within(canvas.getByRole("group", { name: "تاريخ الميلاد" })).getAllByRole("combobox");
    await expect(fields.map((field) => field.getAttribute("aria-label"))).toEqual(fieldNames("ar"));
    await expect(fields[1]).toHaveTextContent("مارس");
  },
};

/** A range limits the years and, at its ends, the months and days. Field styles use Intl options. */
export const RangeAndFormats: Story = {
  args: {
    label: "Card expiry",
    fields: ["month", "year"],
    monthFormat: { month: "2-digit" },
    min: date("2026-11-01"),
    max: date("2031-12-31"),
    defaultValue: date("2026-12-01"),
  },
  play: async ({ canvas }) => {
    const fields = within(canvas.getByRole("group", { name: "Card expiry" })).getAllByRole("combobox");
    const month = at(fields, 0);
    const year = at(fields, 1);
    await expect(month).toHaveTextContent("12");
    await userEvent.click(month);
    const months = await within(document.body).findByRole("listbox", {
      name: "month",
    });
    await expect(
      within(months)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["11", "12"]);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(year);
    const years = await within(document.body).findByRole("listbox", {
      name: "year",
    });
    await expect(within(years).getAllByRole("option")).toHaveLength(6);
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

/** Phone: the field opens the full-screen CHOOSE DATE page with month, day and year wheels. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ args, canvas }) => {
    const field = canvas.getByRole("combobox", { name: /Date of birth/u });
    await expect(field).toHaveTextContent("1/31/2024");
    await userEvent.click(field);
    const dialog = await within(document.body).findByRole("dialog", {
      name: "CHOOSE DATE",
    });
    await expect(field).toHaveAttribute("aria-controls", dialog.id);
    const wheels = within(dialog).getAllByRole("listbox");
    await expect(wheels.map((wheel) => wheel.getAttribute("aria-label"))).toEqual(["month", "day", "year"]);
    const month = at(wheels, 0);
    month.focus();
    await userEvent.keyboard("{ArrowDown}");
    // The day wheel shrinks to February's 29 days and keeps the date valid.
    await waitFor(() =>
      expect(within(dialog).getByRole("listbox", { name: "day" })).toHaveAttribute(
        "aria-activedescendant",
        expect.stringContaining("option-28"),
      ),
    );
    await expect(args.onValueChange).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "done" }));
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    await expect(lastValue(args.onValueChange)).toBe("2024-02-29");
    await expect(field).toHaveTextContent("2/29/2024");
    await expect(field).toHaveFocus();
  },
};

/** A short phone view can scroll to its commands without clipping the center wheel cell. */
export const PhoneShortView: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas }) => {
    const field = canvas.getByRole("combobox", { name: /Date of birth/u });
    const frame = field.closest<HTMLElement>(".metro-provider");
    if (!frame) throw new Error("Expected a phone frame.");
    const previousSize = frame.style.blockSize;
    frame.style.blockSize = "10rem";
    try {
      await userEvent.click(field);
      const dialog = await within(document.body).findByRole("dialog", { name: "CHOOSE DATE" });
      const month = within(dialog).getByRole("listbox", { name: "month" });
      await waitFor(() => {
        const selected = month.querySelector(".metro-wheel-picker-cell[data-selected]");
        if (!selected) throw new Error("Expected the selected month.");
        const wheel = month.getBoundingClientRect();
        const cell = selected.getBoundingClientRect();
        expect(cell.top).toBeGreaterThanOrEqual(wheel.top - 1);
        expect(cell.bottom).toBeLessThanOrEqual(wheel.bottom + 1);
      });
      const cancel = within(dialog).getByRole("button", { name: "cancel" });
      cancel.scrollIntoView({ block: "nearest" });
      await userEvent.click(cancel);
      await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
      await expect(field).toHaveFocus();
    } finally {
      frame.style.blockSize = previousSize;
    }
  },
};

/** Phone: cancel (✕), Escape and back leave the date unchanged. */
export const PhoneCancel: Story = {
  parameters: { platform: "phone" },
  play: async ({ args, canvas }) => {
    const field = canvas.getByRole("combobox", { name: /Date of birth/u });
    await userEvent.click(field);
    await within(document.body).findByRole("dialog");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.click(within(page()).getByRole("button", { name: "cancel" }));
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    await userEvent.click(field);
    await within(document.body).findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    await expect(args.onValueChange).not.toHaveBeenCalled();
    await expect(field).toHaveTextContent("1/31/2024");
  },
};

/** Phone in Traditional Chinese: translated page title and commands, year-month-day wheels. */
export const PhoneTraditionalChinese: Story = {
  args: {
    label: "出生日期",
    locale: "zh-Hant",
    defaultValue: date("2026-03-05"),
  },
  parameters: { platform: "phone" },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: /出生日期/u }));
    const dialog = await within(document.body).findByRole("dialog", {
      name: "選擇日期",
    });
    await expect(
      within(dialog)
        .getAllByRole("listbox")
        .map((wheel) => wheel.getAttribute("aria-label")),
    ).toEqual(["年", "月", "日"]);
    await expect(within(dialog).getByRole("button", { name: "完成" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
  },
};

/** Forms: submits the ISO date; required, reset and React form actions work. */
export const InAForm: Story = {
  render: function Render() {
    const [saved, save] = useActionState((_: string, data: FormData) => {
      const birthday = data.get("birthday");
      return typeof birthday === "string" ? birthday : "";
    }, "");
    return (
      <form action={save} className="sb-metro-stack" style={{ justifyItems: "start" }}>
        <DatePicker label="Birthday" name="birthday" required defaultValue={date("1990-07-04")} locale="en-US" />
        <Button type="submit">Save</Button>
        <output>{saved && `Saved ${saved}`}</output>
      </form>
    );
  },
  play: async ({ canvas }) => {
    const month = at(within(canvas.getByRole("group", { name: "Birthday" })).getAllByRole("combobox"), 0);
    month.focus();
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(await canvas.findByText("Saved 1990-08-04")).toBeInTheDocument();
    await waitFor(() => expect(month).toHaveTextContent("July"));
  },
};

/** A required empty field takes focus on validation and clears the error after a valid selection. */
export const RequiredCorrection: Story = {
  render: () => (
    <form className="sb-metro-stack" style={{ justifyItems: "start" }} onSubmit={(event) => event.preventDefault()}>
      <DatePicker label="Birthday" name="birthday" required defaultValue={null} locale="en-US" />
      <Button type="submit">Save</Button>
    </form>
  ),
  play: async ({ canvas }) => {
    const month = within(canvas.getByRole("group", { name: "Birthday" })).getByRole("combobox", { name: "month" });
    await expect(month).toHaveAttribute("aria-required", "true");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(month).toHaveFocus();
    await expect(month).toHaveAttribute("aria-invalid", "true");
    await userEvent.keyboard("{Home}");
    await expect(month).toHaveTextContent("January");
    await waitFor(() => expect(month).not.toHaveAttribute("aria-invalid"));
  },
};

/** An external label names both the empty and the populated phone field. */
export const PhoneExternalLabel: Story = {
  parameters: { platform: "phone" },
  render: () => (
    <>
      <p id="delivery-date-label">Delivery date</p>
      <DatePicker
        aria-labelledby="delivery-date-label"
        defaultValue={null}
        locale="en-US"
        min={date("2024-02-29")}
        max={date("2024-02-29")}
      />
    </>
  ),
  play: async ({ canvas }) => {
    const field = canvas.getByRole("combobox", { name: "Delivery date" });
    // A pointer can activate a button without focusing it in WebKit.
    field.click();
    const dialog = await within(document.body).findByRole("dialog", { name: "CHOOSE DATE" });
    await expect(within(dialog).getByRole("listbox", { name: "month" })).toHaveFocus();
    await userEvent.click(within(dialog).getByRole("button", { name: "done" }));
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    await expect(field).toHaveAccessibleName("Delivery date");
    await expect(field).toHaveTextContent("2/29/2024");
    await expect(field).toHaveFocus();
  },
};

/** In a short phone viewport, each wheel fits between the title and the action bar. */
export const PhoneLandscape: Story = {
  parameters: { platform: "phone" },
  render: (args) => (
    <MetroProvider platform="phone" style={{ inlineSize: "100%", blockSize: 240 }}>
      <DatePicker {...args} />
    </MetroProvider>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: /Date of birth/u }));
    const dialog = await within(document.body).findByRole("dialog", { name: "CHOOSE DATE" });
    const done = within(dialog).getByRole("button", { name: "done" });
    const wheels = within(dialog).getAllByRole("listbox");
    await Promise.all(
      wheels.map((wheel) =>
        expect(wheel.getBoundingClientRect().bottom).toBeLessThanOrEqual(done.getBoundingClientRect().top),
      ),
    );
    await userEvent.click(done);
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
  },
};

/** Reset closes the edit and leaves a controlled date with no explicit default in the caller's state. */
export const PhoneControlledReset: Story = {
  args: { id: "controlled-birthday", name: "birthday", defaultValue: undefined, value: date("2024-01-31") },
  parameters: { platform: "phone" },
  render: (args) => (
    <form aria-label="Profile">
      <DatePicker {...args} />
    </form>
  ),
  play: async ({ args, canvas }) => {
    const field = canvas.getByRole("combobox", { name: "Date of birth" });
    await userEvent.click(canvas.getByText("Date of birth"));
    const dialog = await within(document.body).findByRole("dialog", { name: "CHOOSE DATE" });
    await userEvent.keyboard("{ArrowDown}");
    const form = canvas.getByRole("form", { name: "Profile" });
    if (!(form instanceof HTMLFormElement)) throw new TypeError("Expected the profile form.");
    form.reset();
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await expect(field).toHaveFocus();
    await expect(field).toHaveTextContent("1/31/2024");
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

/** A live change to the limits keeps the open draft within the allowed dates. */
export const PhoneChangingBounds: Story = {
  parameters: { platform: "phone" },
  render: function Render(args) {
    const [max, setMax] = useState(args.max);
    return (
      <DatePicker
        {...args}
        max={max}
        onKeyDown={(event) => {
          if (event.key === "F2") setMax(date("2024-01-15"));
        }}
      />
    );
  },
  play: async ({ args, canvas }) => {
    const field = canvas.getByRole("combobox", { name: "Date of birth" });
    await userEvent.click(field);
    const dialog = await within(document.body).findByRole("dialog", { name: "CHOOSE DATE" });
    await userEvent.keyboard("{F2}");
    await userEvent.click(within(dialog).getByRole("button", { name: "done" }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await expect(field).toHaveTextContent("1/15/2024");
    await expect(lastValue(args.onValueChange)).toBe("2024-01-15");
  },
};
