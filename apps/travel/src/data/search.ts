import { Temporal, plainToday } from "@nmnmcc/metro";
import type { DateRangeValue } from "@nmnmcc/metro";

const isoDate = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/u;

/** A calendar date that the pickers' native form inputs can submit. */
export function searchDate(value: unknown): Temporal.PlainDate | null {
  if (typeof value !== "string" || !isoDate.test(value) || value.startsWith("0000")) return null;
  try {
    return Temporal.PlainDate.from(value);
  } catch {
    return null;
  }
}

/** Fill dates omitted by a URL with the same defaults as the search form. */
export function searchDates(start: string | undefined, end: string | undefined, minNights = 0): DateRangeValue {
  const first = searchDate(start) ?? plainToday();
  const last = searchDate(end);
  const earliest = first.add({ days: minNights });
  return { start: first, end: last && Temporal.PlainDate.compare(last, earliest) >= 0 ? last : earliest };
}

/** A URL or form count constrained to the values offered by its picker. */
export function searchCount(value: unknown, max: number): number | undefined {
  if (typeof value !== "number" && (typeof value !== "string" || !/^[0-9]+$/u.test(value))) return undefined;
  const count = Number(value);
  return Number.isInteger(count) && count >= 1 && count <= max ? count : undefined;
}
