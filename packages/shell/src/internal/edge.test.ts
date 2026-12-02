import { describe, expect, it } from "vitest";

import { distanceToEdge, edgeAt, isEdgeSwipe, physicalEdge } from "./edge.js";

const viewport = { left: 0, top: 0, width: 1000, height: 800 };

describe("edge gestures", () => {
  it("mirrors start and end edges in right-to-left layouts", () => {
    expect(physicalEdge("end", "ltr")).toBe("right");
    expect(physicalEdge("end", "rtl")).toBe("left");
    expect(physicalEdge("start", "rtl")).toBe("right");
    expect(physicalEdge("bottom", "rtl")).toBe("bottom");
  });

  it("measures the distance to each edge", () => {
    expect(distanceToEdge({ x: 990, y: 10 }, "end", viewport, "ltr")).toBe(10);
    expect(distanceToEdge({ x: 990, y: 10 }, "end", viewport, "rtl")).toBe(990);
    expect(distanceToEdge({ x: 500, y: 795 }, "bottom", viewport, "ltr")).toBe(5);
  });

  it("finds the edge a touch starts on", () => {
    expect(edgeAt({ x: 999, y: 400 }, ["top", "bottom", "end"], viewport, "ltr")).toBe("end");
    expect(edgeAt({ x: 1, y: 400 }, ["end"], viewport, "rtl")).toBe("end");
    expect(edgeAt({ x: 500, y: 400 }, ["top", "bottom", "end"], viewport, "ltr")).toBeUndefined();
    expect(edgeAt({ x: -1, y: 5 }, ["top"], viewport, "ltr")).toBeUndefined();
    expect(edgeAt({ x: 999, y: 801 }, ["end"], viewport, "ltr")).toBeUndefined();
  });

  it("accepts inward swipes that travel far enough and mostly across the edge", () => {
    expect(isEdgeSwipe({ x: 995, y: 400 }, { x: 930, y: 410 }, "end", "ltr")).toBe(true);
    expect(isEdgeSwipe({ x: 5, y: 400 }, { x: 70, y: 410 }, "end", "rtl")).toBe(true);
    expect(isEdgeSwipe({ x: 500, y: 795 }, { x: 505, y: 700 }, "bottom", "ltr")).toBe(true);
    expect(isEdgeSwipe({ x: 500, y: 795 }, { x: 505, y: 770 }, "bottom", "ltr")).toBe(false);
    expect(isEdgeSwipe({ x: 500, y: 795 }, { x: 700, y: 700 }, "bottom", "ltr")).toBe(false);
    expect(isEdgeSwipe({ x: 500, y: 5 }, { x: 500, y: -60 }, "top", "ltr")).toBe(false);
  });
});
