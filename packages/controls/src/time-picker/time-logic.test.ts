import { Temporal } from "temporal-polyfill";
import { describe, expect, it } from "vitest";

import {
  coerceTime,
  displayHour,
  formatHour,
  formatMinute,
  formatPeriod,
  formatTime,
  fullDay,
  hourValues,
  localeHourCycle,
  minuteValues,
  normalizeStep,
  parseTime,
  periodValues,
  snapToStep,
  timeFieldOrder,
  timeValue,
  withTimeField,
} from "./time-logic.js";

const time = (value: string): Temporal.PlainTime => Temporal.PlainTime.from(value);

describe("clock math", () => {
  it("reads the locale's clock", () => {
    expect(localeHourCycle("en-US")).toBe("h12");
    expect(localeHourCycle("en-GB")).toBe("h23");
    expect(localeHourCycle("zh-Hant")).toBe("h12");
    expect(localeHourCycle("de")).toBe("h23");
  });
  it("snaps minutes down onto the step", () => {
    expect(normalizeStep(0)).toBe(1);
    expect(normalizeStep(90)).toBe(60);
    expect(snapToStep(time("10:07"), 15).toString()).toBe("10:00:00");
    expect(snapToStep(time("10:59"), 15).toString()).toBe("10:45:00");
  });
  it("shows 12, 1 … 11 on a 12-hour clock", () => {
    expect(displayHour(0, "h12")).toBe(12);
    expect(displayHour(13, "h12")).toBe(1);
    expect(displayHour(0, "h23")).toBe(0);
    expect(hourValues("h12", "pm", fullDay, 1)).toEqual([12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
    expect(hourValues("h23", "am", fullDay, 1)).toHaveLength(24);
  });
  it("lists minutes on the step grid", () => {
    expect(minuteValues(9, fullDay, 15)).toEqual([0, 15, 30, 45]);
    expect(minuteValues(9, fullDay, 60)).toEqual([0]);
    expect(minuteValues(9, fullDay, 1)).toHaveLength(60);
  });
  it("respects a range", () => {
    const range = { min: time("09:30"), max: time("17:15") };
    expect(hourValues("h23", "am", range, 15)).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(minuteValues(9, range, 15)).toEqual([30, 45]);
    expect(minuteValues(17, range, 15)).toEqual([0, 15]);
    expect(periodValues(range, 15)).toEqual(["am", "pm"]);
    expect(periodValues({ min: time("13:00"), max: time("18:00") }, 1)).toEqual(["pm"]);
    expect(coerceTime(time("08:00"), range, 15).toString()).toBe("09:30:00");
    expect(coerceTime(time("18:00"), range, 15).toString()).toBe("17:15:00");
  });
  it("offers the lower bound when no step falls inside the range", () => {
    const range = { min: time("09:07"), max: time("09:12") };
    expect(hourValues("h23", "am", range, 15)).toEqual([9]);
    expect(minuteValues(9, range, 15)).toEqual([7]);
    expect(periodValues(range, 15)).toEqual(["am"]);
    expect(coerceTime(time("10:00"), range, 15).toString()).toBe("09:07:00");
  });
  it("changes one field at a time", () => {
    expect(withTimeField(time("09:41"), "period", "pm", fullDay, 1).toString()).toBe("21:41:00");
    expect(withTimeField(time("21:41"), "period", "am", fullDay, 1).toString()).toBe("09:41:00");
    expect(withTimeField(time("12:10"), "period", "am", fullDay, 1).toString()).toBe("00:10:00");
    expect(withTimeField(time("09:41"), "hour", 15, fullDay, 1).toString()).toBe("15:41:00");
    expect(withTimeField(time("09:41"), "minute", 5, fullDay, 1).toString()).toBe("09:05:00");
  });
  it("parses and serializes HH:mm", () => {
    expect(parseTime("07:05")?.toString()).toBe("07:05:00");
    expect(parseTime("25:00")).toBeNull();
    expect(parseTime(null)).toBeNull();
    expect(timeValue(time("07:05:30"))).toBe("07:05");
  });
});

describe("locale formatting", () => {
  it("orders the fields by locale", () => {
    expect(timeFieldOrder("en-US", "h12")).toEqual(["hour", "minute", "period"]);
    expect(timeFieldOrder("zh-Hant", "h12")).toEqual(["period", "hour", "minute"]);
    expect(timeFieldOrder("ar", "h12")).toEqual(["hour", "minute", "period"]);
    expect(timeFieldOrder("en-US", "h23")).toEqual(["hour", "minute"]);
  });
  it("formats fields with Intl", () => {
    expect(formatPeriod("am", "en-US")).toBe("AM");
    expect(formatPeriod("pm", "zh-Hant")).toBe("下午");
    expect(formatPeriod("pm", "ar")).toBe("م");
    expect(formatHour(0, "h12", "en")).toBe("12");
    expect(formatHour(7, "h23", "en")).toBe("7");
    expect(formatMinute(5, "en")).toBe("05");
    expect(formatTime(time("15:07"), "en-US", "h12")).toBe("3:07 PM");
    expect(formatTime(time("15:07"), "en-US", "h23")).toBe("15:07");
  });
});
