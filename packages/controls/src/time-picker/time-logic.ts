/**
 * Clock math and locale formatting for `TimePicker`, on Temporal plain times. Pure functions; Intl supplies the
 * hour cycle, field order, day-period names and digits for each locale.
 */

import { Temporal } from "temporal-polyfill";

export type TimeField = "hour" | "minute" | "period";

/** `h12`: 12-hour clock with a day-period field. `h23`: 24-hour clock. */
export type HourCycle = "h12" | "h23";

export type DayPeriod = "am" | "pm";

export interface TimeRange {
  readonly min: Temporal.PlainTime;
  readonly max: Temporal.PlainTime;
}

export const fullDay: TimeRange = {
  min: Temporal.PlainTime.from("00:00"),
  max: Temporal.PlainTime.from("23:59"),
};

/** The locale's preferred clock (`h11`/`h12` → 12-hour, `h23`/`h24` → 24-hour). */
export function localeHourCycle(locale: string): HourCycle {
  const intlLocale = new Intl.Locale(locale) as Intl.Locale & {
    getHourCycles?: () => string[];
  };
  const preferred =
    intlLocale.getHourCycles?.()[0] ?? new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
  return preferred === "h11" || preferred === "h12" ? "h12" : "h23";
}

/** Minute step clamped to 1–60; 60 offers only the full hour. */
export function normalizeStep(step: number | undefined): number {
  if (step === undefined || !Number.isFinite(step)) return 1;
  return Math.min(Math.max(Math.round(step), 1), 60);
}

/** Moves the minutes down onto the step grid (10:07 with a 15-minute step is 10:00). */
export function snapToStep(time: Temporal.PlainTime, step: number): Temporal.PlainTime {
  const minute = time.minute - (time.minute % normalizeStep(step));
  return Temporal.PlainTime.from({ hour: time.hour, minute });
}

export function clampTime(time: Temporal.PlainTime, { min, max }: TimeRange): Temporal.PlainTime {
  if (Temporal.PlainTime.compare(time, min) < 0) return min;
  if (Temporal.PlainTime.compare(time, max) > 0) return max;
  return time;
}

function minutesOf(time: Temporal.PlainTime): number {
  return time.hour * 60 + time.minute;
}

/** Every allowed minute of the day for the range and step, as minutes since midnight. */
function allowedMinutes(range: TimeRange, step: number): number[] {
  const size = normalizeStep(step);
  const min = minutesOf(range.min);
  const max = minutesOf(range.max);
  const values: number[] = [];
  for (let hour = range.min.hour; hour <= range.max.hour; hour++) {
    for (let minute = 0; minute < 60; minute += size) {
      const total = hour * 60 + minute;
      if (total >= min && total <= max) values.push(total);
    }
  }
  // A range between steps still needs one selectable time inside its bounds.
  return values.length > 0 ? values : [min];
}

/** Rounds down to the minute step, then picks the first available option from there or the last option. */
export function coerceTime(time: Temporal.PlainTime, range: TimeRange, step: number): Temporal.PlainTime {
  const allowed = allowedMinutes(range, step);
  const target = minutesOf(snapToStep(clampTime(time, range), step));
  const pick = allowed.find((value) => value >= target) ?? allowed.at(-1) ?? target;
  return Temporal.PlainTime.from({
    hour: Math.floor(pick / 60),
    minute: pick % 60,
  });
}

export function periodOf(time: Temporal.PlainTime): DayPeriod {
  return time.hour < 12 ? "am" : "pm";
}

/** Hour shown on a 12-hour clock (12, 1, 2 … 11). */
export function displayHour(hour: number, cycle: HourCycle): number {
  if (cycle === "h23") return hour;
  return hour % 12 === 0 ? 12 : hour % 12;
}

/**
 * Hour values for the hour field. On a 12-hour clock they are the hours of the current day period in the order
 * 12, 1 … 11 (as 24-hour values); on a 24-hour clock 0 … 23. Hours without an allowed minute are left out.
 */
export function hourValues(cycle: HourCycle, period: DayPeriod, range: TimeRange, step: number): number[] {
  const allowed = new Set(allowedMinutes(range, step).map((total) => Math.floor(total / 60)));
  const hours =
    cycle === "h23"
      ? Array.from({ length: 24 }, (_, hour) => hour)
      : Array.from({ length: 12 }, (_, index) => index + (period === "pm" ? 12 : 0));
  return hours.filter((hour) => allowed.has(hour));
}

/** Minute values for `hour` on the step grid inside the range. */
export function minuteValues(hour: number, range: TimeRange, step: number): number[] {
  return allowedMinutes(range, step)
    .filter((total) => Math.floor(total / 60) === hour)
    .map((total) => total % 60);
}

/** Day periods that contain an allowed time. */
export function periodValues(range: TimeRange, step: number): DayPeriod[] {
  const allowed = allowedMinutes(range, step);
  const periods: DayPeriod[] = [];
  if (allowed.some((total) => total < 720)) periods.push("am");
  if (allowed.some((total) => total >= 720)) periods.push("pm");
  return periods;
}

/** Changes one field, keeping the others, and coerces the result onto the step grid inside the range. */
export function withTimeField(
  time: Temporal.PlainTime,
  field: TimeField,
  value: number | DayPeriod,
  range: TimeRange,
  step: number,
): Temporal.PlainTime {
  let hour = time.hour;
  let minute = time.minute;
  if (field === "hour" && typeof value === "number") hour = value;
  if (field === "minute" && typeof value === "number") minute = value;
  if (field === "period" && typeof value === "string") hour = (hour % 12) + (value === "pm" ? 12 : 0);
  return coerceTime(Temporal.PlainTime.from({ hour, minute }), range, step);
}

/** Parses `HH:mm` (or `HH:mm:ss`); `null` for anything else. */
export function parseTime(value: string | null | undefined): Temporal.PlainTime | null {
  if (!value) return null;
  try {
    return Temporal.PlainTime.from(value, { overflow: "reject" });
  } catch {
    return null;
  }
}

/** `HH:mm`, the value a native time input carries. */
export function timeValue(time: Temporal.PlainTime): string {
  return time.toString({ smallestUnit: "minute" });
}

interface TimeFormatter {
  format: (time: Temporal.PlainTime) => string;
  formatToParts: (time: Temporal.PlainTime) => Intl.DateTimeFormatPart[];
}

/** The wall-clock time as a UTC instant on the epoch day, so formatting in UTC never shifts it. */
function epochInstant(time: Temporal.PlainTime): Date {
  return new Date(Date.UTC(1970, 0, 1, time.hour, time.minute));
}

/** Formats wall-clock times as UTC instants on the epoch day, so the time zone never shifts them. */
function timeFormat(locale: string, cycle: HourCycle, options: Intl.DateTimeFormatOptions): TimeFormatter {
  const formatter = new Intl.DateTimeFormat(locale, {
    hourCycle: cycle,
    timeZone: "UTC",
    ...options,
  });
  return {
    format: (time) => formatter.format(epochInstant(time)),
    formatToParts: (time) => formatter.formatToParts(epochInstant(time)),
  };
}

/**
 * Field order for `locale` and clock (`hour minute period` in English, `period hour minute` in Chinese and
 * Korean). The period field is left out on a 24-hour clock.
 */
export function timeFieldOrder(locale: string, cycle: HourCycle): TimeField[] {
  const order = timeFormat(locale, cycle, {
    hour: "numeric",
    minute: "2-digit",
  })
    .formatToParts(Temporal.PlainTime.from("15:07"))
    .map((part) => (part.type === "dayPeriod" ? "period" : part.type))
    .filter((type): type is TimeField => type === "hour" || type === "minute" || type === "period");
  const unique = [...new Set(order)];
  if (cycle === "h12" && !unique.includes("period")) unique.push("period");
  return unique.filter((field) => cycle === "h12" || field !== "period");
}

/** Translated day-period name (`AM`, `上午`, `ص`). */
export function formatPeriod(period: DayPeriod, locale: string): string {
  const sample = Temporal.PlainTime.from({ hour: period === "am" ? 9 : 15 });
  return (
    timeFormat(locale, "h12", { hour: "numeric" })
      .formatToParts(sample)
      .find((part) => part.type === "dayPeriod")?.value ?? period.toUpperCase()
  );
}

/** Hour text: no leading zero on either clock, in the locale's digits. */
export function formatHour(hour: number, cycle: HourCycle, locale: string): string {
  return new Intl.NumberFormat(locale, { useGrouping: false }).format(displayHour(hour, cycle));
}

/** Minute text: always two digits, in the locale's digits. */
export function formatMinute(minute: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    useGrouping: false,
    minimumIntegerDigits: 2,
  }).format(minute);
}

/** The whole time in the locale's short form, for the phone field and the accessible value. */
export function formatTime(time: Temporal.PlainTime, locale: string, cycle: HourCycle): string {
  return timeFormat(locale, cycle, {
    hour: "numeric",
    minute: "2-digit",
  }).format(time);
}

/** Translated field name (`hour`, `時`, `الساعات`). */
export function timeFieldName(field: TimeField, locale: string): string {
  return new Intl.DisplayNames(locale, { type: "dateTimeField" }).of(field === "period" ? "dayPeriod" : field) ?? field;
}

/** The current wall-clock time, to the minute. */
export function now(): Temporal.PlainTime {
  return Temporal.Now.plainTimeISO().round({
    smallestUnit: "minute",
    roundingMode: "floor",
  });
}
