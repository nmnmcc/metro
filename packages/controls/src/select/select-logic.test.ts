import { describe, expect, it } from "vitest";
import { pickerStrings } from "./picker-strings.js";
import {
  dropdownLayout,
  edgeEnabled,
  isPrintableKey,
  nextEnabled,
  pageEnabled,
  resolveLocale,
  typeahead,
  typeaheadTimeout,
} from "./select-logic.js";

const fruit = ["Apple", "Apricot", "Banana", "Blueberry", "Cherry", "Éclair"];

describe("typeahead", () => {
  it("finds the next option starting with the typed letter", () => {
    expect(typeahead(fruit, "b", 0, null, 0).index).toBe(2);
    expect(typeahead(fruit, "B", 2, null, 0).index).toBe(3);
  });
  it("cycles when the same letter repeats", () => {
    const first = typeahead(fruit, "a", -1, null, 0);
    expect(first.index).toBe(0);
    const second = typeahead(fruit, "a", first.index, first.state, 100);
    expect(second.index).toBe(1);
    const third = typeahead(fruit, "a", second.index, second.state, 200);
    expect(third.index).toBe(0);
  });
  it("refines the match while typing quickly", () => {
    const b = typeahead(fruit, "b", 0, null, 0);
    const bl = typeahead(fruit, "l", b.index, b.state, 300);
    expect(bl.index).toBe(3);
    expect(bl.state.query).toBe("bl");
  });
  it("starts over after the timeout", () => {
    const b = typeahead(fruit, "b", 0, null, 0);
    expect(typeahead(fruit, "c", b.index, b.state, typeaheadTimeout + 1).state.query).toBe("c");
  });
  it("ignores accents and case and skips disabled options", () => {
    expect(typeahead(fruit, "e", 0, null, 0).index).toBe(5);
    expect(typeahead(fruit, "b", 0, null, 0, { disabled: (index) => index === 2 }).index).toBe(3);
    expect(typeahead(fruit, "z", 0, null, 0).index).toBe(-1);
    expect(typeahead([], "a", 0, null, 0).index).toBe(-1);
  });
  it("detects printable keys", () => {
    expect(
      isPrintableKey({
        key: "a",
        ctrlKey: false,
        metaKey: false,
        altKey: false,
      }),
    ).toBe(true);
    expect(
      isPrintableKey({
        key: "a",
        ctrlKey: true,
        metaKey: false,
        altKey: false,
      }),
    ).toBe(false);
    expect(
      isPrintableKey({
        key: "ArrowDown",
        ctrlKey: false,
        metaKey: false,
        altKey: false,
      }),
    ).toBe(false);
    expect(
      isPrintableKey({
        key: " ",
        ctrlKey: false,
        metaKey: false,
        altKey: false,
      }),
    ).toBe(false);
  });
});

describe("keyboard movement", () => {
  const disabled = (index: number): boolean => index === 1 || index === 4;
  it("skips disabled options and stops at the ends", () => {
    expect(nextEnabled(5, 0, 1, disabled)).toBe(2);
    expect(nextEnabled(5, 3, 1, disabled)).toBe(3);
    expect(nextEnabled(5, 2, -1, disabled)).toBe(0);
  });
  it("finds the edges", () => {
    expect(edgeEnabled(5, 1, disabled)).toBe(0);
    expect(edgeEnabled(5, -1, disabled)).toBe(3);
    expect(edgeEnabled(2, 1, () => true)).toBe(-1);
  });
  it("pages and lands on an enabled option", () => {
    expect(pageEnabled(5, 0, 4, disabled)).toBe(3);
    expect(pageEnabled(5, 3, -2, disabled)).toBe(0);
  });
});

describe("dropdownLayout", () => {
  const rows = (count: number): number[] => Array.from({ length: count }, () => 40);
  it("puts the selected option over the field", () => {
    const layout = dropdownLayout({
      fieldTop: 400,
      fieldHeight: 40,
      itemHeights: rows(5),
      anchorIndex: 2,
      viewportHeight: 1000,
      inset: 0,
    });
    expect(layout).toEqual({ offset: -80, height: 200, scrollTop: 0 });
  });
  it("shows at most nine options and scrolls the rest into place", () => {
    const layout = dropdownLayout({
      fieldTop: 500,
      fieldHeight: 40,
      itemHeights: rows(30),
      anchorIndex: 15,
      viewportHeight: 1200,
      inset: 0,
    });
    expect(layout.height).toBe(360);
    expect(layout.offset).toBe(-160);
    expect(layout.scrollTop).toBe(11 * 40);
  });
  it("fills toward nine options near the start of the list", () => {
    const layout = dropdownLayout({
      fieldTop: 500,
      fieldHeight: 40,
      itemHeights: rows(30),
      anchorIndex: 0,
      viewportHeight: 1200,
      inset: 0,
    });
    expect(layout.height).toBe(360);
    expect(layout.offset).toBe(0);
    expect(layout.scrollTop).toBe(0);
  });
  it("shows fewer options above near the top edge and keeps the selection over the field", () => {
    const layout = dropdownLayout({
      fieldTop: 50,
      fieldHeight: 40,
      itemHeights: rows(16),
      anchorIndex: 5,
      viewportHeight: 900,
      inset: 2,
    });
    // One option fits above, the rest fill below; the list scrolls to start at option 4.
    expect(layout.offset).toBe(-42);
    expect(layout.scrollTop).toBe(4 * 40);
    expect(layout.height).toBe(9 * 40 + 4);
    const selectedCenter = 50 + layout.offset + 2 + 40 + 20;
    expect(selectedCenter).toBe(70);
  });
  it("shifts to stay inside the viewport", () => {
    const top = dropdownLayout({
      fieldTop: 20,
      fieldHeight: 40,
      itemHeights: rows(5),
      anchorIndex: 4,
      viewportHeight: 600,
      inset: 0,
    });
    expect(top.offset).toBe(-20);
    const bottom = dropdownLayout({
      fieldTop: 560,
      fieldHeight: 40,
      itemHeights: rows(5),
      anchorIndex: 0,
      viewportHeight: 600,
      inset: 0,
    });
    expect(bottom.offset + 560 + bottom.height).toBe(600);
  });
  it("scrolls when the viewport is shorter than the window", () => {
    const layout = dropdownLayout({
      fieldTop: 10,
      fieldHeight: 40,
      itemHeights: rows(9),
      anchorIndex: 8,
      viewportHeight: 200,
      inset: 0,
    });
    expect(layout.height).toBe(200);
    expect(layout.offset + 10).toBeGreaterThanOrEqual(0);
    expect(layout.scrollTop).toBeGreaterThan(0);
  });
  it("collapses to the field without options", () => {
    expect(
      dropdownLayout({
        fieldTop: 0,
        fieldHeight: 40,
        itemHeights: [],
        anchorIndex: 0,
        viewportHeight: 600,
        inset: 0,
      }),
    ).toEqual({ offset: 0, height: 40, scrollTop: 0 });
  });
});

describe("locale and strings", () => {
  it("prefers the explicit locale", () => {
    expect(resolveLocale("ar")).toBe("ar");
    expect(resolveLocale()).toBeTypeOf("string");
  });
  it("picks page strings by language and script", () => {
    expect(pickerStrings("en-GB").chooseDate).toBe("CHOOSE DATE");
    expect(pickerStrings("zh-Hant").chooseTime).toBe("選擇時間");
    expect(pickerStrings("zh-CN").chooseTime).toBe("选择时间");
    expect(pickerStrings("ar").done).toBe("تم");
    expect(pickerStrings("fr").cancel).toBe("cancel");
  });
});
