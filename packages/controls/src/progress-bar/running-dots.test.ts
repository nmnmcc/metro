import { describe, expect, it } from "vitest";
import { dotMetrics, loopMs, runningDotsTimeline } from "./running-dots.js";

describe("dotMetrics", () => {
  it("grows the dots with the bar", () => {
    expect(dotMetrics(150)).toEqual({ diameter: 4, gap: 4 });
    expect(dotMetrics(250)).toEqual({ diameter: 5, gap: 7 });
    expect(dotMetrics(600)).toEqual({ diameter: 6, gap: 9 });
  });
});

/** The keyframes at `index`, failing loudly when missing. */
function frames(list: readonly Keyframe[][], index: number): Keyframe[] {
  const found = list.at(index);
  if (found === undefined) throw new Error(`No keyframes at ${index}`);
  return found;
}

describe("runningDotsTimeline", () => {
  const timeline = runningDotsTimeline(600, 1);

  it("loops five dots forever", () => {
    expect(timeline.timing).toEqual({ duration: loopMs, iterations: Number.POSITIVE_INFINITY });
    expect(timeline.dots).toHaveLength(5);
    expect(timeline.slots).toHaveLength(5);
  });

  it("rushes each dot to a third, holds, then rushes to two thirds and hides it", () => {
    const first = frames(timeline.dots, 0);
    expect(first.map((frame) => frame["translate"])).toEqual([
      "0px 0",
      "200px 0",
      "200px 0",
      "400px 0",
      "400px 0",
      "400px 0",
    ]);
    expect(first.at(-2)?.["opacity"]).toBe(0);
    expect(first[0]?.easing).toBe("cubic-bezier(0.4, 0, 0.6, 1)");
    expect(first[3]?.offset).toBeCloseTo(3 / 3.917);
  });

  it("staggers the dots by 167 ms and keeps them hidden until they start", () => {
    const last = frames(timeline.dots, 4);
    expect(last[0]).toMatchObject({ offset: 0, opacity: 0 });
    expect(last[2]).toMatchObject({ opacity: 1 });
    expect(last[2]?.offset).toBeCloseTo(0.667 / 3.917);
  });

  it("keeps every offset in order", () => {
    for (const list of [...timeline.dots, ...timeline.slots]) {
      const offsets = list.map((frame) => frame.offset);
      expect(offsets).toEqual(offsets.toSorted((a, b) => Number(a) - Number(b)));
    }
  });

  it("mirrors right to left", () => {
    const rtl = runningDotsTimeline(600, -1);
    expect(frames(rtl.dots, 0).at(1)?.["translate"]).toBe("-200px 0");
    expect(rtl.group.at(0)?.["translate"]).toBe("66px 0");
  });
});
