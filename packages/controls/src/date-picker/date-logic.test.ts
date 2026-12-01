import { Temporal } from "temporal-polyfill";
import { describe, expect, it } from "vitest";

import {
  clampDate,
  dateFieldName,
  dateFieldOrder,
  daysInMonth,
  dayValues,
  defaultDateRange,
  formatDate,
  formatDateField,
  formatNumber,
  isLeapYear,
  monthValues,
  normalizeRange,
  parseDate,
  withField,
  yearValues,
} from "./date-logic.js";

const date = (value: string): Temporal.PlainDate => Temporal.PlainDate.from(value);
const wide = defaultDateRange(date("2026-06-15"));

describe("calendar math", () => {
  it("spans 100 whole years either side of today by default", () => {
    expect(wide.min.toString()).toBe("1926-01-01");
    expect(wide.max.toString()).toBe("2126-12-31");
  });
  it("preserves an explicit bound outside the default range", () => {
    const now = date("2026-06-15");
    const earliest = date("2200-03-15");
    const latest = date("1600-02-29");
    expect(defaultDateRange(now, earliest)).toEqual({ min: earliest, max: earliest });
    expect(defaultDateRange(now, undefined, latest)).toEqual({ min: latest, max: latest });
  });
  it("knows month lengths and leap years", () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(1900, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(isLeapYear(2028)).toBe(true);
    expect(isLeapYear(2100)).toBe(false);
  });
  it("constrains the day when the month or year changes", () => {
    expect(withField(date("2026-01-31"), "month", 2, wide).toString()).toBe("2026-02-28");
    expect(withField(date("2024-02-29"), "year", 2025, wide).toString()).toBe("2025-02-28");
    expect(withField(date("2026-03-05"), "day", 31, wide).toString()).toBe("2026-03-31");
  });
  it("clamps into the range", () => {
    const range = { min: date("2026-03-10"), max: date("2027-02-20") };
    expect(clampDate(date("2026-01-01"), range).toString()).toBe("2026-03-10");
    expect(withField(date("2026-12-25"), "year", 2027, range).toString()).toBe("2027-02-20");
    expect(normalizeRange(range.max, range.min)).toEqual(range);
  });
  it("lists only values inside the range", () => {
    const range = { min: date("2026-03-10"), max: date("2027-02-20") };
    expect(yearValues(range)).toEqual([2026, 2027]);
    expect(monthValues(2026, range)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(monthValues(2027, range)).toEqual([1, 2]);
    expect(dayValues(2026, 3, range)[0]).toBe(10);
    expect(dayValues(2027, 2, range).at(-1)).toBe(20);
    expect(dayValues(2024, 2, wide)).toHaveLength(29);
  });
  it("parses ISO dates strictly", () => {
    expect(parseDate("2026-03-05")?.toString()).toBe("2026-03-05");
    expect(parseDate("2026-02-30")).toBeNull();
    expect(parseDate("")).toBeNull();
    expect(parseDate("tomorrow")).toBeNull();
  });
});

describe("locale formatting", () => {
  it("orders fields by locale", () => {
    expect(dateFieldOrder("en-US")).toEqual(["month", "day", "year"]);
    expect(dateFieldOrder("en-GB")).toEqual(["day", "month", "year"]);
    expect(dateFieldOrder("zh-Hant")).toEqual(["year", "month", "day"]);
    expect(dateFieldOrder("ar")).toEqual(["day", "month", "year"]);
    expect(dateFieldOrder("en-US", ["month", "year"])).toEqual(["month", "year"]);
  });
  it("formats each field with Intl", () => {
    const value = date("2026-03-05");
    expect(formatDateField(value, "month", "en")).toBe("March");
    expect(formatDateField(value, "month", "en", { month: { month: "short" } })).toBe("Mar");
    expect(formatDateField(value, "day", "en")).toBe("5");
    expect(formatDateField(value, "day", "en", { day: { day: "2-digit" } })).toBe("05");
    expect(
      formatDateField(value, "day", "en", {
        day: { day: "numeric", weekday: "short" },
      }),
    ).toBe("5 Thu");
    expect(formatDateField(value, "year", "en")).toBe("2026");
    expect(formatDateField(value, "year", "en", { year: { year: "2-digit" } })).toBe("26");
    expect(formatDateField(value, "month", "zh-Hant")).toBe("3月");
    expect(formatDateField(value, "month", "ar")).toBe("مارس");
  });
  it("formats whole dates, field names and numbers", () => {
    expect(formatDate(date("2026-03-05"), "en-US")).toBe("3/5/2026");
    expect(dateFieldName("month", "en")).toBe("month");
    expect(dateFieldName("year", "zh-Hant")).toBe("年");
    expect(formatNumber(2026, "en")).toBe("2026");
    expect(formatNumber(3, "en", 2)).toBe("03");
    expect(formatNumber(3, "ar-EG", 2)).toBe("٠٣");
  });
});
