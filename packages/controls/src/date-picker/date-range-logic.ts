/**
 * Rules for a pair of linked dates, such as depart and return or check-in and check-out.
 */

import { Temporal } from "temporal-polyfill";

/** A start date and an end date; either can be `null` while the user has not chosen it. */
export interface DateRangeValue {
  readonly start: Temporal.PlainDate | null;
  readonly end: Temporal.PlainDate | null;
}

export function minimumRangeLength(minLength: number): number {
  return Number.isFinite(minLength) ? Math.max(0, Math.floor(minLength)) : 0;
}

/**
 * The range after the user changes one end. Moving the start past the end carries the end along and keeps the
 * length of the stay when it fits before `max`. Moving the end earlier than allowed pulls the start back by
 * the minimum length. `minLength` is the shortest gap in days (1 for a hotel night, 0 for a same-day return).
 */
export function updateDateRange(
  previous: DateRangeValue,
  edge: "start" | "end",
  date: Temporal.PlainDate | null,
  minLength = 0,
  max?: Temporal.PlainDate,
): DateRangeValue {
  const gap = minimumRangeLength(minLength);
  if (edge === "start") {
    const { end: previousEnd } = previous;
    const end = max && previousEnd && Temporal.PlainDate.compare(previousEnd, max) > 0 ? max : previousEnd;
    if (!date || !end) return { start: date, end };
    const firstEnd = date.add({ days: gap });
    if (Temporal.PlainDate.compare(end, firstEnd) >= 0) return { start: date, end };
    const length = previous.start ? Math.max(gap, previous.start.until(end).days) : gap;
    const carriedLength = max ? Math.min(length, date.until(max).days) : length;
    return { start: date, end: date.add({ days: carriedLength }) };
  }
  const { start } = previous;
  if (!date || !start) return { start, end: date };
  const latestStart = date.subtract({ days: gap });
  if (Temporal.PlainDate.compare(start, latestStart) <= 0) return { start, end: date };
  return { start: latestStart, end: date };
}

/** The earliest end date the end picker offers: the start plus `minLength` days, but never before `min`. */
export function earliestEnd(
  start: Temporal.PlainDate | null,
  min: Temporal.PlainDate | undefined,
  minLength = 0,
): Temporal.PlainDate | undefined {
  if (!start) return min;
  const floor = start.add({ days: minimumRangeLength(minLength) });
  return min && Temporal.PlainDate.compare(min, floor) > 0 ? min : floor;
}
