/**
 * Calendar math and locale formatting for `DatePicker`, on Temporal plain dates in the Gregorian calendar.
 * Pure functions; Intl supplies field order, names and digits for each locale.
 */

import { Temporal } from "temporal-polyfill";

export type DateField = "year" | "month" | "day";

export interface DateRange {
  readonly min: Temporal.PlainDate;
  readonly max: Temporal.PlainDate;
}

/** Day field style: the day number, optionally with the weekday name. */
export interface DayFormat {
  readonly day?: "numeric" | "2-digit";
  readonly weekday?: "long" | "short" | "narrow";
}

/** Month field style: a number or a name. */
export interface MonthFormat {
  readonly month?: "numeric" | "2-digit" | "long" | "short" | "narrow";
}

/** Year field style. */
export interface YearFormat {
  readonly year?: "numeric" | "2-digit";
}

export interface DateFormats {
  readonly day?: DayFormat;
  readonly month?: MonthFormat;
  readonly year?: YearFormat;
}

/** Metro defaults: day number, full month name, full year. */
export const defaultDateFormats: {
  readonly day: DayFormat;
  readonly month: MonthFormat;
  readonly year: YearFormat;
} = {
  day: { day: "numeric" },
  month: { month: "long" },
  year: { year: "numeric" },
};

/** The default range spans 100 years before and after `around`, in whole years. */
export const defaultYearSpan = 100;

/** The range a date picker offers: `min` and `max` when given, else 100 whole years either side of `around`. */
export function defaultDateRange(
  around: Temporal.PlainDate,
  min?: Temporal.PlainDate,
  max?: Temporal.PlainDate,
): DateRange {
  if (min && max) return normalizeRange(min, max);
  const first = min ?? Temporal.PlainDate.from({ year: around.year - defaultYearSpan, month: 1, day: 1 });
  const last = max ?? Temporal.PlainDate.from({ year: around.year + defaultYearSpan, month: 12, day: 31 });
  if (Temporal.PlainDate.compare(first, last) <= 0) return { min: first, max: last };
  // An explicit bound takes precedence over the default window.
  const bound = min ?? max ?? first;
  return { min: bound, max: bound };
}

/** Normalizes a range so `min <= max`. */
export function normalizeRange(min: Temporal.PlainDate, max: Temporal.PlainDate): DateRange {
  return Temporal.PlainDate.compare(min, max) <= 0 ? { min, max } : { min: max, max: min };
}

export function clampDate(date: Temporal.PlainDate, { min, max }: DateRange): Temporal.PlainDate {
  if (Temporal.PlainDate.compare(date, min) < 0) return min;
  if (Temporal.PlainDate.compare(date, max) > 0) return max;
  return date;
}

export function isLeapYear(year: number): boolean {
  return Temporal.PlainYearMonth.from({ year, month: 2 }).inLeapYear;
}

export function daysInMonth(year: number, month: number): number {
  return Temporal.PlainYearMonth.from({ year, month }).daysInMonth;
}

function span(from: number, to: number): number[] {
  return Array.from({ length: Math.max(to - from + 1, 0) }, (_, index) => from + index);
}

/** Years inside the range. */
export function yearValues({ min, max }: DateRange): number[] {
  return span(min.year, max.year);
}

/** Months of `year` that contain at least one date inside the range. */
export function monthValues(year: number, { min, max }: DateRange): number[] {
  const first = year === min.year ? min.month : 1;
  const last = year === max.year ? max.month : 12;
  return span(first, last);
}

/** Days of the given year and month within the range. Get month lengths and leap years from the calendar. */
export function dayValues(year: number, month: number, { min, max }: DateRange): number[] {
  const first = year === min.year && month === min.month ? min.day : 1;
  const last = year === max.year && month === max.month ? max.day : daysInMonth(year, month);
  return span(first, last);
}

/**
 * Changes one field and keeps the date valid: the day is constrained to the new month's length (31 January →
 * February gives 28 or 29 February), then the result is clamped into the range.
 */
export function withField(
  date: Temporal.PlainDate,
  field: DateField,
  value: number,
  range: DateRange,
): Temporal.PlainDate {
  const next = date.with({ [field]: value }, { overflow: "constrain" });
  return clampDate(next, range);
}

/** Parses an ISO 8601 calendar date (`2026-03-05`); `null` for anything else. */
export function parseDate(value: string | null | undefined): Temporal.PlainDate | null {
  if (!value) return null;
  try {
    return Temporal.PlainDate.from(value, { overflow: "reject" });
  } catch {
    return null;
  }
}

/** The calendar day as a UTC instant, so Intl formats exactly that day whatever the time zone. */
function toInstant(date: Temporal.PlainDate): Date {
  const instant = new Date(0);
  instant.setUTCFullYear(date.year, date.month - 1, date.day);
  return instant;
}

interface DateFormatter {
  format: (date: Temporal.PlainDate) => string;
  formatToParts: (date: Temporal.PlainDate) => Intl.DateTimeFormatPart[];
}

function dateTimeFormat(locale: string, options: Intl.DateTimeFormatOptions): DateFormatter {
  const formatter = new Intl.DateTimeFormat(locale, {
    calendar: "gregory",
    timeZone: "UTC",
    ...options,
  });
  return {
    format: (date) => formatter.format(toInstant(date)),
    formatToParts: (date) => formatter.formatToParts(toInstant(date)),
  };
}

/**
 * Field order for `locale` (for example, month-day-year in en-US, day-month-year in en-GB and Arabic,
 * year-month-day in Chinese), read from a full date formatted with the given styles. Only `fields` are returned.
 */
export function dateFieldOrder(
  locale: string,
  fields: readonly DateField[] = ["year", "month", "day"],
  formats: DateFormats = {},
): DateField[] {
  const formatter = dateTimeFormat(locale, {
    ...defaultDateFormats.year,
    ...defaultDateFormats.month,
    day: "numeric",
    ...formats.year,
    ...formats.month,
    ...(formats.day?.day ? { day: formats.day.day } : {}),
  });
  const order = formatter
    .formatToParts(Temporal.PlainDate.from({ year: 2001, month: 11, day: 22 }))
    .map((part) => part.type)
    .filter((type): type is DateField => type === "year" || type === "month" || type === "day");
  const unique = [...new Set(order)];
  for (const field of ["year", "month", "day"] as const) if (!unique.includes(field)) unique.push(field);
  return unique.filter((field) => fields.includes(field));
}

/** Text for one field of `date` in `locale` (`"March"`, `"5"`, `"Thursday 5"`, `"2026"`, `"2026年"`). */
export function formatDateField(
  date: Temporal.PlainDate,
  field: DateField,
  locale: string,
  formats: DateFormats = {},
): string {
  if (field === "year")
    return dateTimeFormat(locale, {
      ...defaultDateFormats.year,
      ...formats.year,
    }).format(date);
  if (field === "month")
    return dateTimeFormat(locale, {
      ...defaultDateFormats.month,
      ...formats.month,
    }).format(date);
  return dateTimeFormat(locale, {
    ...defaultDateFormats.day,
    ...formats.day,
  }).format(date);
}

/** Weekday name (`Thursday`, `星期四`, `الخميس`). */
export function formatWeekday(date: Temporal.PlainDate, locale: string, weekday: "long" | "short" = "long"): string {
  return dateTimeFormat(locale, { weekday }).format(date);
}

/** The whole date in the locale's medium form, for the phone field and the accessible value. */
export function formatDate(
  date: Temporal.PlainDate,
  locale: string,
  fields: readonly DateField[] = ["year", "month", "day"],
): string {
  return dateTimeFormat(locale, {
    ...(fields.includes("year") ? { year: "numeric" } : {}),
    ...(fields.includes("month") ? { month: fields.includes("day") ? "numeric" : "long" } : {}),
    ...(fields.includes("day") ? { day: "numeric" } : {}),
  }).format(date);
}

/** Translated field name (`"month"`, `"月"`, `"الشهر"`) for labels and placeholders. */
export function dateFieldName(field: DateField, locale: string): string {
  return new Intl.DisplayNames(locale, { type: "dateTimeField" }).of(field) ?? field;
}

/** A number in the locale's digits, without grouping (years read `2026`, not `2,026`). */
export function formatNumber(value: number, locale: string, minimumIntegerDigits = 1): string {
  return new Intl.NumberFormat(locale, {
    useGrouping: false,
    minimumIntegerDigits,
  }).format(value);
}

/** Today's date in the user's time zone. */
export function today(): Temporal.PlainDate {
  return Temporal.Now.plainDateISO();
}
