import { describe, expect, it } from "vitest";

import { nextMenuIndex } from "./menu-keys.js";

describe("nextMenuIndex", () => {
  const disabled = [false, true, false, false];

  it("moves down and wraps to the first item", () => {
    expect(nextMenuIndex(disabled, 0, "ArrowDown")).toBe(2);
    expect(nextMenuIndex(disabled, 3, "ArrowDown")).toBe(0);
  });

  it("moves up, skipping disabled items, and wraps to the last item", () => {
    expect(nextMenuIndex(disabled, 2, "ArrowUp")).toBe(0);
    expect(nextMenuIndex(disabled, 0, "ArrowUp")).toBe(3);
  });

  it("jumps to the first and last enabled items", () => {
    expect(nextMenuIndex([true, false, false, true], 2, "Home")).toBe(1);
    expect(nextMenuIndex([true, false, false, true], 1, "End")).toBe(2);
  });

  it("enters the menu from no focused item", () => {
    expect(nextMenuIndex(disabled, -1, "ArrowDown")).toBe(0);
    expect(nextMenuIndex(disabled, -1, "ArrowUp")).toBe(3);
  });

  it("returns -1 when every item is disabled", () => {
    expect(nextMenuIndex([true, true], 0, "ArrowDown")).toBe(-1);
  });
});
