import { Temporal } from "temporal-polyfill";
import { describe, expect, it } from "vitest";

import { earliestEnd, updateDateRange } from "./date-range-logic.js";

const d = (value: string): Temporal.PlainDate => Temporal.PlainDate.from(value);
const iso = ({ start, end }: { start: Temporal.PlainDate | null; end: Temporal.PlainDate | null }): string =>
  `${start?.toString() ?? "-"}/${end?.toString() ?? "-"}`;

describe("updateDateRange", () => {
  const trip = { start: d("2026-03-05"), end: d("2026-03-08") };

  it("keeps the end when the start stays before it", () => {
    expect(iso(updateDateRange(trip, "start", d("2026-03-06")))).toBe("2026-03-06/2026-03-08");
  });

  it("carries the end along and keeps the length when the start passes it", () => {
    expect(iso(updateDateRange(trip, "start", d("2026-03-20")))).toBe("2026-03-20/2026-03-23");
  });

  it("pulls the start back when the end moves before it", () => {
    expect(iso(updateDateRange(trip, "end", d("2026-03-01")))).toBe("2026-03-01/2026-03-01");
    expect(iso(updateDateRange(trip, "end", d("2026-03-01"), 1))).toBe("2026-02-28/2026-03-01");
  });

  it("enforces the minimum length", () => {
    expect(iso(updateDateRange(trip, "start", d("2026-03-08"), 1))).toBe("2026-03-08/2026-03-11");
    expect(iso(updateDateRange({ start: null, end: d("2026-03-08") }, "start", d("2026-03-08"), 1))).toBe(
      "2026-03-08/2026-03-09",
    );
  });

  it("leaves an empty end alone", () => {
    expect(iso(updateDateRange({ start: null, end: null }, "start", d("2026-03-05")))).toBe("2026-03-05/-");
    expect(iso(updateDateRange(trip, "end", null))).toBe("2026-03-05/-");
  });
});

describe("earliestEnd", () => {
  it("is the start plus the minimum length, or min when later", () => {
    expect(earliestEnd(d("2026-03-05"), undefined, 1)?.toString()).toBe("2026-03-06");
    expect(earliestEnd(d("2026-03-05"), d("2026-04-01"))?.toString()).toBe("2026-04-01");
    expect(earliestEnd(null, d("2026-04-01"))?.toString()).toBe("2026-04-01");
  });
});
