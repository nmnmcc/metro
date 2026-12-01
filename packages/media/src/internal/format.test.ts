import { describe, expect, it } from "vitest";

import {
  clamp,
  composeClock,
  composeSpoken,
  formatClock,
  formatPercent,
  formatRemaining,
  formatSpokenDuration,
  splitTime,
} from "./format.js";

describe("media time formatting", () => {
  it("splits seconds into whole hours, minutes and seconds", () => {
    expect(splitTime(3723.9)).toEqual({ hours: 1, minutes: 2, seconds: 3 });
    expect(splitTime(-5)).toEqual({ hours: 0, minutes: 0, seconds: 0 });
    expect(splitTime(Number.NaN)).toEqual({ hours: 0, minutes: 0, seconds: 0 });
    expect(splitTime(Number.POSITIVE_INFINITY)).toEqual({ hours: 0, minutes: 0, seconds: 0 });
  });

  it("shows minutes and seconds below an hour, and hours from an hour", () => {
    expect(formatClock(65, "en")).toBe("01:05");
    expect(formatClock(3723, "en")).toBe("1:02:03");
    expect(formatClock(5, "en", 3600)).toBe("0:00:05");
  });

  it("composes the same clock with Intl.NumberFormat when DurationFormat is missing", () => {
    expect(composeClock(splitTime(65), "en", false)).toBe(formatClock(65, "en"));
    expect(composeClock(splitTime(3723), "en", true)).toBe(formatClock(3723, "en"));
    expect(composeClock(splitTime(65), "ar-EG", false)).toBe("٠١:٠٥");
  });

  it("marks remaining time with a minus sign", () => {
    expect(formatRemaining(30, "en")).toBe("−00:30");
  });

  it("speaks durations with units", () => {
    expect(formatSpokenDuration(65, "en")).toBe("1 minute, 5 seconds");
    expect(formatSpokenDuration(0, "en")).toBe("0 seconds");
    expect(formatSpokenDuration(3600, "en")).toBe("1 hour");
    expect(composeSpoken(splitTime(65), "en")).toBe("1 minute, 5 seconds");
    expect(composeSpoken(splitTime(0), "en")).toBe("0 seconds");
  });

  it("formats percentages and clamps", () => {
    expect(formatPercent(0.5, "en")).toBe("50%");
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-1, 0, 1)).toBe(0);
  });
});
