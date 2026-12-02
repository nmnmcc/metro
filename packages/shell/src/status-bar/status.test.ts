import { describe, expect, it } from "vitest";

import { connectionKind, dataConnectionLabel, formatStatusTime, signalBars } from "./status.js";

describe("status indicators", () => {
  it("approximates signal bars from the effective connection type", () => {
    expect(signalBars({ online: false, effectiveType: "4g" })).toBe(0);
    expect(signalBars({ online: true, effectiveType: "slow-2g" })).toBe(1);
    expect(signalBars({ online: true, effectiveType: "2g" })).toBe(2);
    expect(signalBars({ online: true, effectiveType: "3g" })).toBe(3);
    expect(signalBars({ online: true, effectiveType: "4g", rtt: 250 })).toBe(4);
    expect(signalBars({ online: true, effectiveType: "4g", rtt: 50 })).toBe(5);
    expect(signalBars({ online: true })).toBe(5);
  });

  it("labels the data connection", () => {
    expect(dataConnectionLabel({ online: true, effectiveType: "4g" })).toBe("4G");
    expect(dataConnectionLabel({ online: true, effectiveType: "2g" })).toBe("E");
    expect(dataConnectionLabel({ online: false, effectiveType: "4g" })).toBeUndefined();
    expect(dataConnectionLabel({ online: true })).toBeUndefined();
  });

  it("chooses cellular or Wi-Fi indicators", () => {
    expect(connectionKind({ online: true, type: "cellular" })).toBe("cellular");
    expect(connectionKind({ online: true, type: "wifi" })).toBe("wifi");
    expect(connectionKind({ online: true })).toBe("wifi");
    expect(connectionKind({ online: false, type: "wifi" })).toBe("none");
  });

  it("formats the clock without a day period", () => {
    const time = new Date(2026, 10, 27, 14, 5);
    expect(formatStatusTime(time, "en-US")).toBe("2:05");
    expect(formatStatusTime(time, "en-GB")).toBe("14:05");
  });

  it("uses the default locale when the document language is malformed", () => {
    const time = new Date(2026, 10, 27, 14, 5);
    expect(formatStatusTime(time, "en_US")).toBe(formatStatusTime(time));
  });
});
