import { describe, expect, it } from "vitest";

import {
  canonicalPosition,
  createVelocityTracker,
  headerDrift,
  linearKeyframes,
  wrapCopies,
  flickVelocity,
  inertiaDistance,
  lastRest,
  lockAxis,
  panoramaGeometry,
  parallaxOffset,
  parallaxRate,
  restRange,
  sectionAt,
  sectionTarget,
  settlePage,
  settlePanorama,
  wrapIndex,
  wrapPosition,
} from "./gesture.js";
import { contactDistance, createPinchTracker } from "./pinch.js";
import { createWheelStepper, wheelPixels } from "./wheel.js";

/** Four 432 px phone sections on a 480 px screen. */
const phone = panoramaGeometry(
  [432, 432, 432, 432].map((width) => ({ width, horizontal: false })),
  480,
);

describe("axis lock", () => {
  it("waits for the pan slop and picks the dominant axis", () => {
    expect(lockAxis(4, 3)).toBeNull();
    expect(lockAxis(12, 3)).toBe("x");
    expect(lockAxis(-3, -12)).toBe("y");
    expect(lockAxis(8, 8, 10)).toBe("y");
  });
});

describe("velocity tracker", () => {
  it("measures recent movement only", () => {
    const tracker = createVelocityTracker(100);
    tracker.add(0, 0);
    tracker.add(500, 0);
    tracker.add(550, 50);
    tracker.add(600, 100);
    expect(tracker.velocity()).toBeCloseTo(1, 5);
  });

  it("reports zero after the pointer rests", () => {
    const tracker = createVelocityTracker(100);
    tracker.add(0, 0);
    tracker.add(50, 100);
    expect(tracker.velocity(400)).toBe(0);
    tracker.reset();
    expect(tracker.velocity()).toBe(0);
  });
});

describe("inertia and edges", () => {
  it("projects v² / 2a in the direction of travel", () => {
    expect(inertiaDistance(1, 0.0015)).toBeCloseTo(333.33, 1);
    expect(inertiaDistance(-1, 0.0015)).toBeCloseTo(-333.33, 1);
    expect(inertiaDistance(0)).toBe(0);
  });
});

describe("wrapping", () => {
  it("wraps indices and positions into one turn", () => {
    expect(wrapIndex(-1, 4)).toBe(3);
    expect(wrapIndex(4, 4)).toBe(0);
    expect(wrapIndex(9, 4)).toBe(1);
    expect(wrapIndex(1, 0)).toBe(0);
    expect(wrapPosition(-10, 100)).toBe(90);
    expect(wrapPosition(250, 100)).toBe(50);
  });
});

describe("settlePage (Pivot, FlipView)", () => {
  const base = { count: 4, size: 400, velocity: 0, loop: true } as const;

  it("moves one page after half a page or on a flick", () => {
    expect(settlePage({ ...base, index: 1, offset: 150 })).toBe(1);
    expect(settlePage({ ...base, index: 1, offset: 250 })).toBe(2);
    expect(settlePage({ ...base, index: 1, offset: -250 })).toBe(0);
    expect(settlePage({ ...base, index: 1, offset: 40, velocity: flickVelocity })).toBe(2);
    expect(settlePage({ ...base, index: 1, offset: -40, velocity: -1 })).toBe(0);
  });

  it("ignores a flick against the pan direction", () => {
    expect(settlePage({ ...base, index: 1, offset: 120, velocity: -1 })).toBe(1);
  });

  it("loops for Pivot and stops at the ends for FlipView", () => {
    expect(settlePage({ ...base, index: 3, offset: 300 })).toBe(0);
    expect(settlePage({ ...base, index: 0, offset: -300 })).toBe(3);
    expect(settlePage({ ...base, loop: false, index: 3, offset: 300 })).toBe(3);
    expect(settlePage({ ...base, loop: false, index: 0, offset: -300, velocity: -2 })).toBe(0);
    expect(settlePage({ ...base, count: 1, index: 0, offset: 300 })).toBe(0);
  });
});

describe("panoramaGeometry", () => {
  it("lays sections end to end with the next one peeking", () => {
    expect(phone.sections.map((section) => section.start)).toEqual([0, 432, 864, 1296]);
    expect(phone.total).toBe(1728);
    expect(phone.wrap).toBe(true);
    expect(lastRest(phone)).toBe(1296);
  });

  it("keeps short wrapping sections a viewport apart and stops wrapping when all sections fit", () => {
    const two = panoramaGeometry(
      [432, 432].map((width) => ({ width, horizontal: false })),
      480,
    );
    expect(two.wrap).toBe(true);
    expect(two.gap).toBe(24);
    expect(two.sections.map((section) => section.start)).toEqual([0, 456]);
    expect(two.total - 432).toBe(480);
    const wide = panoramaGeometry(
      [432, 432].map((width) => ({ width, horizontal: false })),
      1366,
    );
    expect(wide.wrap).toBe(false);
    expect(restRange(wide, 1)).toEqual([0, 0]);
    expect(panoramaGeometry([{ width: 432, horizontal: false }], 480).wrap).toBe(false);
  });

  it("gives wide horizontal sections a resting range", () => {
    const geometry = panoramaGeometry(
      [
        { width: 432, horizontal: false },
        { width: 1000, horizontal: true },
        { width: 432, horizontal: false },
      ],
      480,
    );
    expect(restRange(geometry, 1)).toEqual([432, 952]);
    expect(sectionAt(geometry, 700)).toBe(1);
    expect(sectionAt(geometry, 1864 + 10)).toBe(0);
  });
});

describe("settlePanorama", () => {
  it("snaps a slow pan to the nearest section", () => {
    expect(settlePanorama({ geometry: phone, position: 150, velocity: 0, from: 0 })).toEqual({
      position: 0,
      index: 0,
    });
    expect(settlePanorama({ geometry: phone, position: 300, velocity: 0, from: 0 })).toEqual({
      position: 432,
      index: 1,
    });
  });

  it("moves one section per flick", () => {
    expect(settlePanorama({ geometry: phone, position: 40, velocity: 2, from: 0 })).toEqual({
      position: 432,
      index: 1,
    });
    expect(settlePanorama({ geometry: phone, position: 420, velocity: -0.5, from: 1 })).toEqual({
      position: 0,
      index: 0,
    });
  });

  it("wraps from the last section to the first and back", () => {
    expect(settlePanorama({ geometry: phone, position: 1400, velocity: 1, from: 3 })).toEqual({
      position: 1728,
      index: 0,
    });
    expect(settlePanorama({ geometry: phone, position: -100, velocity: -1, from: 0 })).toEqual({
      position: -432,
      index: 3,
    });
    expect(settlePanorama({ geometry: phone, position: 1728 + 432 + 30, velocity: 0, from: 1 })).toEqual({
      position: 1728 + 432,
      index: 1,
    });
  });

  it("keeps a flick in the turn where the drag grabbed the section", () => {
    const two = panoramaGeometry(
      [432, 432].map((width) => ({ width, horizontal: false })),
      480,
    );
    expect(settlePanorama({ geometry: two, origin: -40, position: 470, velocity: 1, from: 0 })).toEqual({
      position: 456,
      index: 1,
    });
  });

  it("stops at the ends without wrap", () => {
    const flat = { ...phone, wrap: false };
    expect(settlePanorama({ geometry: flat, position: -80, velocity: -2, from: 0 })).toEqual({
      position: 0,
      index: 0,
    });
    expect(settlePanorama({ geometry: flat, position: 1350, velocity: 3, from: 3 }).index).toBe(3);
  });

  it("keeps distinct trailing sections selectable when their snap positions coincide", () => {
    const geometry = panoramaGeometry(
      [500, 100, 100].map((width) => ({ width, horizontal: false })),
      400,
      false,
    );
    expect(restRange(geometry, 1)).toEqual([300, 300]);
    expect(restRange(geometry, 2)).toEqual([300, 300]);
    expect(settlePanorama({ geometry, position: 300, velocity: 2, from: 1 })).toEqual({ position: 300, index: 2 });
    expect(settlePanorama({ geometry, position: 300, velocity: 0, from: 2 })).toEqual({ position: 300, index: 2 });
    expect(settlePanorama({ geometry, position: 300, velocity: -2, from: 2 })).toEqual({ position: 300, index: 1 });
  });

  it("pans freely inside a wide section and snaps to its edges", () => {
    const geometry = panoramaGeometry(
      [
        { width: 432, horizontal: false },
        { width: 1000, horizontal: true },
        { width: 432, horizontal: false },
      ],
      480,
    );
    expect(settlePanorama({ geometry, position: 600, velocity: 0, from: 1 })).toEqual({ position: 600, index: 1 });
    expect(settlePanorama({ geometry, position: 600, velocity: 0.3, from: 1 }).position).toBeCloseTo(630, 0);
    expect(settlePanorama({ geometry, position: 900, velocity: 2, from: 1 })).toEqual({ position: 952, index: 1 });
    expect(settlePanorama({ geometry, position: 952, velocity: 2, from: 1 })).toEqual({ position: 1432, index: 2 });
    expect(settlePanorama({ geometry, position: 440, velocity: -2, from: 1 })).toEqual({ position: 432, index: 1 });
  });
});

describe("sectionTarget", () => {
  it("reaches a section the short way round", () => {
    expect(sectionTarget(phone, 0, 1296)).toBe(1728);
    expect(sectionTarget(phone, 3, 0)).toBe(-432);
    expect(sectionTarget(phone, 2, 432)).toBe(864);
    expect(sectionTarget({ ...phone, wrap: false }, 0, 1296)).toBe(0);
  });
});

describe("parallax", () => {
  const background = { width: 1024, period: 1024 };
  const title = { width: 700, period: 1180 };

  it("moves wider layers faster, all slower than the items", () => {
    expect(parallaxRate(background, phone)).toBeCloseTo(544 / 1296, 5);
    expect(parallaxRate(title, phone)).toBeCloseTo(220 / 1296, 5);
    expect(parallaxRate({ width: 300, period: 480 }, phone)).toBe(0);
    expect(parallaxRate(background, phone)).toBeLessThan(1);
  });

  it("crosses the layer's extra width between the first and the last section", () => {
    expect(parallaxOffset(background, phone, 0)).toBe(0);
    expect(parallaxOffset(background, phone, 1296)).toBeCloseTo(544, 5);
    expect(parallaxOffset(title, phone, 648)).toBeCloseTo(110, 5);
  });

  it("travels on to the wrap copy so the turn is seamless", () => {
    expect(parallaxOffset(background, phone, 1512)).toBeCloseTo((544 + 1024) / 2, 5);
    expect(parallaxOffset(background, phone, 1727.999)).toBeCloseTo(1024, 1);
    expect(parallaxOffset(background, phone, -216)).toBeCloseTo((544 + 1024) / 2, 5);
    expect(parallaxOffset(title, phone, 1728)).toBe(0);
  });

  it("clamps without wrap", () => {
    const flat = { ...phone, wrap: false };
    expect(parallaxOffset(background, flat, -50)).toBe(0);
    expect(parallaxOffset(background, flat, 5000)).toBeCloseTo(544 * (1248 / 1248), 0);
  });
});

describe("wheel stepper", () => {
  it("steps once per notch", () => {
    const stepper = createWheelStepper({ threshold: 40, quiet: 200 });
    expect(stepper.push(100, 0)).toBe(1);
    expect(stepper.push(100, 300)).toBe(1);
    expect(stepper.push(-100, 600)).toBe(-1);
  });

  it("ignores touchpad inertia until the wheel rests", () => {
    const stepper = createWheelStepper({ threshold: 40, quiet: 200 });
    expect(stepper.push(10, 0)).toBe(0);
    expect(stepper.push(35, 16)).toBe(1);
    for (let t = 32; t < 600; t += 16) expect(stepper.push(30, t)).toBe(0);
    expect(stepper.push(50, 900)).toBe(1);
  });

  it("converts line and page deltas", () => {
    expect(wheelPixels(3, 1, 500)).toBe(48);
    expect(wheelPixels(1, 2, 500)).toBe(500);
    expect(wheelPixels(7, 0, 500)).toBe(7);
  });
});

describe("pinch tracker", () => {
  it("recognizes a pinch after two consistent moves", () => {
    const pinch = createPinchTracker({ count: 2, slop: 10 });
    expect(pinch.update(200)).toBeNull();
    expect(pinch.update(190)).toBeNull();
    expect(pinch.update(180)).toBe("out");
    expect(pinch.update(170)).toBeNull();
  });

  it("recognizes a spread and ignores jitter", () => {
    const pinch = createPinchTracker({ count: 2, slop: 10 });
    pinch.update(100);
    expect(pinch.update(101)).toBeNull();
    expect(pinch.update(100)).toBeNull();
    expect(pinch.update(102)).toBeNull();
    expect(pinch.update(104)).toBeNull();
    expect(pinch.update(115)).toBe("in");
    pinch.reset();
    expect(pinch.update(50)).toBeNull();
  });

  it("measures contact distance", () => {
    expect(contactDistance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });
});

describe("wrap copies", () => {
  it("gives native scrolling a full turn on both sides and room to show the last snap", () => {
    expect(wrapCopies([432, 432, 432, 432], 480, true)).toEqual({
      leading: [0, 1, 2, 3],
      trailing: [0, 1, 2, 3, 0, 1],
      lead: 1728,
    });
    expect(wrapCopies([300, 200], 480, true)).toEqual({ leading: [0, 1], trailing: [0, 1, 0, 1], lead: 500 });
    expect(wrapCopies([432, 432], 480, false)).toEqual({ leading: [], trailing: [], lead: 0 });
  });

  it("moves a position on a copy by whole turns", () => {
    expect(canonicalPosition(-432, 1728)).toBe(1296);
    expect(canonicalPosition(1728, 1728)).toBe(0);
    expect(canonicalPosition(1728 + 432, 1728)).toBe(432);
    expect(canonicalPosition(864, 1728)).toBe(864);
    expect(canonicalPosition(-0.2, 1728)).toBe(-0.2);
  });
});

describe("scroll-linked keyframes", () => {
  it("samples a piecewise-linear function at its breakpoints", () => {
    const frames = linearKeyframes((p) => Math.min(p, 100) * 2, [100, 500], 0, 200);
    expect(frames).toEqual([
      { offset: 0, value: 0 },
      { offset: 0.5, value: 200 },
      { offset: 1, value: 200 },
    ]);
    expect(linearKeyframes((p) => p, [], 5, 5)).toEqual([{ offset: 0, value: 5 }]);
  });

  it("drifts a wide section's header at half speed", () => {
    const geometry = panoramaGeometry(
      [
        { width: 432, horizontal: false },
        { width: 1000, horizontal: true },
        { width: 432, horizontal: false },
      ],
      480,
    );
    expect(headerDrift(geometry, 1, 432)).toBe(0);
    expect(headerDrift(geometry, 1, 692)).toBe(130);
    expect(headerDrift(geometry, 1, 692 - geometry.total)).toBe(130);
    expect(headerDrift(geometry, 1, 692 + geometry.total)).toBe(130);
    expect(headerDrift(geometry, 1, 1100)).toBe(260);
    expect(headerDrift(geometry, 1, 2000)).toBe(0);
    expect(headerDrift(geometry, 0, 100)).toBe(0);
  });
});
