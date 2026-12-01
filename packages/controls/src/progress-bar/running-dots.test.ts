import { describe, expect, it } from "vitest";

import { loopMs, runningDotsTimeline } from "./running-dots.js";

/** The keyframes at `index`, failing loudly when missing. */
function frames(list: readonly Keyframe[][], index: number): Keyframe[] {
  const found = list.at(index);
  if (found === undefined) throw new Error(`No keyframes at ${index}`);
  return found;
}

describe("runningDotsTimeline", () => {
  const timeline = runningDotsTimeline();

  it("loops five dots forever", () => {
    expect(timeline.timing).toEqual({ duration: loopMs, iterations: Number.POSITIVE_INFINITY });
    expect(timeline.dots).toHaveLength(5);
    expect(timeline.slots).toHaveLength(5);
  });

  it("rushes each dot to a third, holds, then rushes to two thirds and hides it", () => {
    const first = frames(timeline.dots, 0);
    expect(first.map((frame) => frame["translate"])).toEqual([
      "0px",
      "calc(var(--metro-progress-direction) * (100cqi / 3))",
      "calc(var(--metro-progress-direction) * (100cqi / 3))",
      "calc(var(--metro-progress-direction) * (200cqi / 3))",
      "calc(var(--metro-progress-direction) * (200cqi / 3))",
      "calc(var(--metro-progress-direction) * (200cqi / 3))",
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
});
