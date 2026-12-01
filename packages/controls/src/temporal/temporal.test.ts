import { describe, expect, it } from "vitest";

import { Temporal, dateFromPlain, plainDateFromDate, plainTimeFromDate, plainToday } from "./temporal.js";

describe("temporal helpers", () => {
  it("converts a local Date to plain values and back", () => {
    const local = new Date(2024, 1, 29, 18, 45);
    const date = plainDateFromDate(local);
    const time = plainTimeFromDate(local);
    expect(date.toString()).toBe("2024-02-29");
    expect(time.toString()).toBe("18:45:00");
    expect(dateFromPlain(date, time).getTime()).toBe(local.getTime());
  });

  it("uses midnight without a time", () => {
    const date = Temporal.PlainDate.from("2026-03-05");
    expect(dateFromPlain(date).getTime()).toBe(new Date(2026, 2, 5).getTime());
    expect(dateFromPlain(date, null).getHours()).toBe(0);
  });

  it("reads today as a plain date", () => {
    expect(plainToday()).toBeInstanceOf(Temporal.PlainDate);
  });
});
