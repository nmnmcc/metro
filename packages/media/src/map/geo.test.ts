import { describe, expect, it } from "vitest";

import {
  areaFeature,
  circleRing,
  closeRing,
  insideBox,
  lineFeature,
  normalizeBearing,
  sameAngle,
  samePoint,
  toPosition,
} from "./geo.js";

describe("map geometry", () => {
  it("uses GeoJSON coordinate order", () => {
    expect(toPosition({ latitude: 47.6, longitude: -122.3 })).toEqual([-122.3, 47.6]);
    expect(lineFeature([{ latitude: 1, longitude: 2 }]).geometry.coordinates).toEqual([[2, 1]]);
  });

  it("normalizes bearings and compares angles across north", () => {
    expect(normalizeBearing(-90)).toBe(270);
    expect(normalizeBearing(720)).toBe(0);
    expect(normalizeBearing(-360)).toBe(0);
    expect(sameAngle(359.9999999, 0)).toBe(true);
    expect(sameAngle(10, 20)).toBe(false);
    expect(samePoint({ latitude: 1, longitude: 2 }, { latitude: 1, longitude: 2 + 1e-12 })).toBe(true);
    expect(samePoint({ latitude: 1, longitude: -180 }, { latitude: 1, longitude: 180 })).toBe(true);
  });

  it("closes polygon rings and drops degenerate ones", () => {
    expect(
      closeRing([
        [0, 0],
        [1, 0],
        [1, 1],
      ]),
    ).toEqual([
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
    ]);
    expect(closeRing([])).toEqual([]);
    const area = areaFeature([
      [
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 1 },
        { latitude: 1, longitude: 1 },
      ],
      [{ latitude: 0, longitude: 0 }],
    ]);
    expect(area.geometry.coordinates).toHaveLength(1);
  });

  it("does not treat a hole as the exterior of an invalid area", () => {
    const area = areaFeature([
      [{ latitude: 0, longitude: 0 }],
      [
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 1 },
        { latitude: 1, longitude: 1 },
      ],
    ]);
    expect(area.geometry.coordinates).toEqual([]);
  });

  it("draws a closed accuracy circle of the right radius", () => {
    const ring = circleRing({ latitude: 0, longitude: 0 }, 111_195, 4);
    expect(ring).toHaveLength(5);
    expect(ring[0]?.[1]).toBeCloseTo(1, 3);
    expect(ring[0]).toEqual(ring[4]);
  });

  it("keeps an accuracy circle local when the circle straddles the antimeridian", () => {
    const center = { latitude: 0, longitude: 179.9 };
    const ring = circleRing(center, 111_195);
    expect(ring.every(([longitude]) => Math.abs(longitude - center.longitude) <= 1.001)).toBe(true);
    expect(ring.some(([longitude]) => longitude > 180)).toBe(true);
  });

  it("tests screen points against the view", () => {
    expect(insideBox(10, 10, 100, 100, 0)).toBe(true);
    expect(insideBox(-5, 10, 100, 100, 0)).toBe(false);
    expect(insideBox(-5, 10, 100, 100, 10)).toBe(true);
  });
});
