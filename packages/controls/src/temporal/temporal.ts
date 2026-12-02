/**
 * Temporal support for the date and time pickers. The pickers take `Temporal.PlainDate` and `Temporal.PlainTime`
 * values; this module re-exports the polyfill the pickers use, so an app can make those values without its own
 * dependency, plus helpers to move between them and `Date`.
 */

import { Temporal } from "temporal-polyfill";

export { Temporal };

/** The calendar date of `date` in the local time zone. */
export function plainDateFromDate(date: Date): Temporal.PlainDate {
  return new Temporal.PlainDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** The wall-clock time of `date` in the local time zone, to the minute. */
export function plainTimeFromDate(date: Date): Temporal.PlainTime {
  return new Temporal.PlainTime(date.getHours(), date.getMinutes());
}

/** A local `Date` at `date` and `time`; midnight when `time` is missing. */
export function dateFromPlain(date: Temporal.PlainDate, time?: Temporal.PlainTime | null): Date {
  const local = date.toPlainDateTime(time ?? undefined).toZonedDateTime(Temporal.Now.timeZoneId());
  return new Date(local.epochMilliseconds);
}

/** Today's date in the local time zone. */
export function plainToday(): Temporal.PlainDate {
  return Temporal.Now.plainDateISO();
}
