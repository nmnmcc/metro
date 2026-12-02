import { describe, expect, it } from "vitest";

import { fitCommands } from "./overflow.js";

const commands = (...widths: number[]) => widths.map((width) => ({ width }));

describe("fitCommands", () => {
  it("shows every command without a more button when they fit", () => {
    expect(fitCommands({ available: 400, end: commands(100, 100), start: commands(100), more: 40 })).toEqual({
      start: 1,
      end: 2,
      more: false,
    });
  });

  it("moves end commands into the menu from the last one", () => {
    expect(fitCommands({ available: 340, end: commands(100, 100, 100, 100), more: 40 })).toEqual({
      start: 0,
      end: 3,
      more: true,
    });
    expect(fitCommands({ available: 200, end: commands(100, 100, 100, 100), more: 40 })).toEqual({
      start: 0,
      end: 1,
      more: true,
    });
  });

  it("keeps pinned commands and moves start commands last", () => {
    expect(
      fitCommands({ available: 250, start: commands(100, 100), end: commands(100), pinned: commands(100), more: 40 }),
    ).toEqual({ start: 1, end: 0, more: true });
  });

  it("counts gaps and keeps a separator from ending a group", () => {
    expect(
      fitCommands({
        available: 250,
        end: [{ width: 100 }, { width: 2, separator: true }, { width: 100 }, { width: 100 }],
        more: 40,
        gap: 10,
      }),
    ).toEqual({ start: 0, end: 1, more: true });
  });

  it("fits the full groups when only their trailing separators would overflow", () => {
    const separator = { width: 60, separator: true };
    expect(
      fitCommands({
        available: 210,
        start: [{ width: 100 }, separator],
        end: [{ width: 100 }, separator],
        more: 40,
        gap: 10,
      }),
    ).toEqual({ start: 1, end: 1, more: false });
  });

  it("limits phone bars to four buttons and always shows the ellipsis", () => {
    expect(
      fitCommands({ available: 1000, end: commands(80, 80, 80, 80, 80), more: 60, maxVisible: 4, moreAlways: true }),
    ).toEqual({ start: 0, end: 4, more: true });
    expect(
      fitCommands({
        available: 1000,
        start: commands(80, 80),
        end: commands(80, 80, 80),
        pinned: commands(80),
        more: 60,
        maxVisible: 4,
        moreAlways: true,
      }),
    ).toEqual({ start: 2, end: 1, more: true });
    expect(
      fitCommands({ available: 1000, end: [{ width: 80 }, { width: 0, separator: true }], more: 60, maxVisible: 1 }),
    ).toEqual({
      start: 0,
      end: 1,
      more: false,
    });
  });
});
