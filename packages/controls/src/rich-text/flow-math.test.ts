import { describe, expect, it } from "vitest";

import {
  OBJECT_REPLACEMENT,
  boundaryIndex,
  countLines,
  graphemeBoundaries,
  lineStart,
  lookahead,
  sameLine,
  searchFit,
  trimTrailingSpace,
  wordEndBoundaries,
} from "./flow-math.js";
import type { LineRect } from "./flow-math.js";

describe("graphemeBoundaries", () => {
  it("lists every grapheme start plus the end", () => {
    expect([...graphemeBoundaries("abc")]).toEqual([0, 1, 2, 3]);
    expect([...graphemeBoundaries("")]).toEqual([0]);
  });

  it("never splits surrogate pairs, combining marks or emoji sequences", () => {
    const text = "a😀é👩‍👩‍👧b";
    const bounds = [...graphemeBoundaries(text)];
    expect(bounds).toEqual([0, 1, 3, 5, 5 + "👩‍👩‍👧".length, text.length]);
  });

  it("treats an object replacement (inline UI) as one grapheme", () => {
    expect([...graphemeBoundaries(`a${OBJECT_REPLACEMENT}b`)]).toEqual([0, 1, 2, 3]);
  });
});

describe("wordEndBoundaries", () => {
  it("ends words before spaces and punctuation", () => {
    expect([...wordEndBoundaries("the quick, brown")]).toEqual([0, 3, 9, 10, 16]);
  });

  it("keeps CJK and Arabic words as units", () => {
    const ends = [...wordEndBoundaries("مرحبا بالعالم")];
    expect(ends).toContain(5);
    expect(ends.at(-1)).toBe("مرحبا بالعالم".length);
  });
});

describe("boundaryIndex", () => {
  it("finds the first boundary at or after an offset", () => {
    const bounds = Int32Array.from([0, 2, 5, 9]);
    expect(boundaryIndex(bounds, 0)).toBe(0);
    expect(boundaryIndex(bounds, 3)).toBe(2);
    expect(boundaryIndex(bounds, 9)).toBe(3);
    expect(boundaryIndex(bounds, 10)).toBe(4);
  });
});

describe("searchFit", () => {
  it("finds the largest fitting index of a monotone predicate", () => {
    for (const limit of [0, 1, 7, 63, 64, 65, 500, 999]) {
      expect(searchFit(0, 999, (index) => index <= limit)).toBe(limit);
    }
  });

  it("respects the lower bound and never probes beyond the upper bound", () => {
    const probes: number[] = [];
    const result = searchFit(
      10,
      20,
      (index) => {
        probes.push(index);
        return index <= 15;
      },
      100,
    );
    expect(result).toBe(15);
    expect(Math.max(...probes)).toBeLessThanOrEqual(20);
    expect(Math.min(...probes)).toBeGreaterThan(10);
  });

  it("costs logarithmic probes in the length of the fitting run", () => {
    let probes = 0;
    searchFit(
      0,
      1_000_000,
      (index) => {
        probes++;
        return index <= 1200;
      },
      1000,
    );
    expect(probes).toBeLessThan(16);
  });

  it("returns the lower bound when nothing more fits", () => {
    expect(searchFit(4, 9, () => false)).toBe(4);
  });
});

/** Fake layout: each grapheme is one box; `lines[i]` is the line number of grapheme i; lines are 20 px apart. */
function layout(lines: number[], height = 18, pitch = 20): (position: number) => LineRect | null {
  return (position) => {
    const line = lines[position];
    if (line === undefined || line < 0) return null;
    return { top: line * pitch, bottom: line * pitch + height };
  };
}

describe("lineStart", () => {
  const positions = Int32Array.from({ length: 12 }, (_, index) => index);

  it("walks back to the first grapheme of the line", () => {
    // "the quick brown": line 0 = 0..5, line 1 = 6..11
    const rects = layout([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1]);
    expect(lineStart(positions, 9, rects)).toBe(6);
    expect(lineStart(positions, 6, rects)).toBe(6);
  });

  it("skips collapsed white space between lines", () => {
    const rects = layout([0, 0, 0, -1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(lineStart(positions, 7, rects)).toBe(4);
  });

  it("returns the offset itself when it starts a line", () => {
    const rects = layout([0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2]);
    expect(lineStart(positions, 8, rects)).toBe(8);
  });

  it("works when glyph boxes of adjacent lines overlap (tight leading)", () => {
    // 74 px icon boxes on a 68 px pitch, as with 56/68 header text.
    const rects = layout([0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2], 74, 68);
    expect(lineStart(positions, 5, rects)).toBe(3);
  });

  it("never goes before the first position", () => {
    const rects = layout([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(lineStart(positions.subarray(4), 9, rects)).toBe(4);
  });
});

describe("sameLine / countLines", () => {
  it("groups boxes of mixed sizes on one line", () => {
    expect(sameLine({ top: 0, bottom: 20 }, { top: 4, bottom: 16 })).toBe(true);
    expect(sameLine({ top: 0, bottom: 20 }, { top: 24, bottom: 44 })).toBe(false);
  });

  it("counts lines and ignores empty boxes", () => {
    const rects: LineRect[] = [
      { top: 0, bottom: 20 },
      { top: 2, bottom: 18 },
      { top: 10, bottom: 10 },
      { top: 24, bottom: 44 },
      { top: 48, bottom: 68 },
      { top: 50, bottom: 66 },
    ];
    expect(countLines(rects)).toBe(3);
    expect(countLines([])).toBe(0);
  });
});

describe("lookahead and trimTrailingSpace", () => {
  it("looks ahead to the end of the current word", () => {
    expect(lookahead("the quick brown", 5)).toBe(10);
    expect(lookahead("unbreakable", 2)).toBe(11);
    expect(lookahead("x".repeat(1000), 0, 50)).toBe(50);
  });

  it("drops white space before an ellipsis", () => {
    expect(trimTrailingSpace("the quick  ", 0, 11)).toBe(9);
    expect(trimTrailingSpace("   ", 1, 3)).toBe(1);
  });
});
