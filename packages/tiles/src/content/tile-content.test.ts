import { assert, describe, expect, it } from "vitest";

import {
  opaqueTileColor,
  phoneFlipBack,
  phoneTileCount,
  phoneTileSummary,
  updatePhoneTile,
  validatePhoneTile,
} from "./phone-tile.js";
import type { PhoneTile } from "./phone-tile.js";
import {
  isPeekLayout,
  isTileContentError,
  layoutForSize,
  layoutSummary,
  resolveBranding,
  validateTileContent,
} from "./tile-content.js";
import type { TileContent } from "./tile-content.js";

const image = { src: "/a.png", alt: "Coast" };

function catchError(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error("Expected an error");
}

describe("validateTileContent", () => {
  it("accepts every layout family at every size", () => {
    const content: TileContent = {
      small: { layout: "icon", icon: image },
      medium: {
        layout: "peek-image",
        image,
        back: { kind: "heading-lines", heading: "Lunch", lines: ["Noon", "Cafe", "Rio"] },
      },
      wide: { layout: "columns", heading: "Scores", rows: [["A", "1"]], split: "wide-label" },
      large: {
        layout: "thumbnail-list",
        heading: "Inbox",
        placement: "end",
        items: [{ image, text: { kind: "heading-body", heading: "Ann", body: "Hi" } }],
      },
    };
    expect(validateTileContent(content)).toBe(content);
    const layouts: TileContent[] = [
      { medium: { layout: "block", block: "12", label: "Tasks" } },
      { medium: { layout: "body", body: "Text" } },
      { wide: { layout: "large-body", body: "Big" } },
      { wide: { layout: "block-lines", block: "3", label: "days", lines: ["a", "b", "c", "d"] } },
      { wide: { layout: "block-body", block: "3", label: "days", body: "x" } },
      { wide: { layout: "image-collection", images: [image, image, image, image, image] } },
      { wide: { layout: "banner", image, caption: { kind: "lines", lines: ["a", "b"] } } },
      { wide: { layout: "thumbnail", image, text: { kind: "large-body", body: "x" } } },
      { wide: { layout: "thumbnail-portrait", image, heading: "h", body: "b" } },
      {
        wide: { layout: "peek-collection", images: [image], back: { kind: "large-body", body: "x" }, thumbnail: image },
      },
      { wide: { layout: "peek-banner", image, back: { kind: "lines", lines: ["1", "2", "3", "4", "5"] } } },
      { wide: { layout: "icon-text", icon: image, heading: "3", lines: ["a", "b"] } },
      { large: { layout: "headline", heading: "h", subheadings: ["a", "b"], lines: ["c", "d"] } },
      {
        large: {
          layout: "list",
          items: [
            { kind: "body", body: "a" },
            { kind: "heading-lines", heading: "h", lines: ["1", "2"] },
          ],
        },
      },
      {
        large: {
          layout: "block-summary",
          heading: "h",
          lines: ["a"],
          details: ["1", "2", "3", "4"],
          block: "9",
          label: "l",
        },
      },
      { large: { layout: "block-image", image, block: "9", headings: ["a", "b"], details: ["c"] } },
      { large: { layout: "image-collection", images: [image], caption: { kind: "body", body: "x" } } },
      { large: { layout: "overlay", image, heading: "h", text: { kind: "lines", lines: ["1", "2", "3"] } } },
      { large: { layout: "thumbnail-summary", image, heading: "h", body: "b", line: "l" } },
      { large: { layout: "columns", rows: Array.from({ length: 11 }, () => ["a", "b"] as const), split: "even" } },
    ];
    for (const entry of layouts) expect(() => validateTileContent(entry)).not.toThrow();
  });

  it.each([
    [null, "content", "Expected tile content"],
    [{}, "content", "at least one size"],
    [{ huge: {} }, "content", 'Unknown field "huge"'],
    [{ medium: { layout: "columns" } }, "medium.layout", "is not a medium tile layout"],
    [{ small: { layout: "block" } }, "small.layout", "is not a small tile layout"],
    [{ medium: { layout: "lines", lines: ["1", "2", "3", "4", "5"] } }, "medium.lines", "At most 4 entries fit, not 5"],
    [{ wide: { layout: "heading-lines", heading: "h", lines: ["1", "2", "3", "4", "5"] } }, "wide.lines", "At most 4"],
    [{ medium: { layout: "image", image: { src: "" } } }, "medium.image.src", "needs a src"],
    [{ medium: { layout: "heading-body", heading: 3, body: "x" } }, "medium.heading", "Expected text"],
    [
      { medium: { layout: "peek-image", image, back: { kind: "large-body", body: "x" } } },
      "medium.back.kind",
      "does not fit here",
    ],
    [{ wide: { layout: "image-collection", images: [] } }, "wide.images", "At least 1 entry is needed"],
    [
      { wide: { layout: "image-collection", images: Array.from({ length: 6 }, () => image) } },
      "wide.images",
      "At most 5",
    ],
    [
      { wide: { layout: "columns", heading: "h", rows: Array.from({ length: 5 }, () => ["a", "b"]), split: "even" } },
      "wide.rows",
      "At most 4",
    ],
    [{ wide: { layout: "columns", rows: [["a"]], split: "even" } }, "wide.rows[0]", "[label, value] pair"],
    [{ wide: { layout: "columns", rows: [["a", "b"]], split: "half" } }, "wide.split", "must be even"],
    [
      { wide: { layout: "banner", image, caption: { kind: "heading-body", heading: "h", body: "b" } } },
      "wide.caption.kind",
      "use body, lines",
    ],
    [
      { wide: { layout: "peek-image", image, thumbnail: image, back: { kind: "lines", lines: [] } } },
      "wide.back.kind",
      "heading-body, large-body",
    ],
    [
      { large: { layout: "list", items: Array.from({ length: 4 }, () => ({ kind: "body", body: "x" })) } },
      "large.items",
      "At most 3",
    ],
    [{ large: { layout: "overlay", image } }, "large", "needs a heading or text"],
    [{ large: { layout: "thumbnail-list", placement: "middle", items: [] } }, "large.placement", "start or end"],
    [{ medium: { layout: "body", body: "x" }, branding: "brand" }, "branding", "none, logo or name"],
  ])("rejects %j", (value, path, message) => {
    const error = catchError(() => validateTileContent(value));
    expect(isTileContentError(error)).toBe(true);
    expect(error).toHaveProperty("path", path);
    expect(String(error)).toContain(message);
  });
});

describe("layout rules", () => {
  const content: TileContent = {
    small: { layout: "image", image },
    medium: { layout: "icon", icon: image },
    wide: { layout: "columns", rows: [["a", "b"]], split: "even" },
    large: { layout: "image", image },
    branding: "name",
  };

  it("picks the layout per size and form factor", () => {
    expect(layoutForSize(content, "small", "desktop")).toBeUndefined();
    expect(layoutForSize(content, "small", "phone")?.layout).toBe("image");
    expect(layoutForSize(content, "medium", "desktop")).toBeUndefined();
    expect(layoutForSize(content, "medium", "phone")?.layout).toBe("icon");
    expect(layoutForSize(content, "wide", "desktop")?.layout).toBe("columns");
    expect(layoutForSize(content, "wide", "phone")).toBeUndefined();
    expect(layoutForSize(content, "large", "phone")).toBeUndefined();
  });

  it("lets a medium phone tile show a mosaic", () => {
    const mosaic = { medium: { layout: "image-collection", images: [image] } } as const;
    expect(validateTileContent(mosaic)).toBe(mosaic);
    expect(layoutForSize(mosaic, "medium", "phone")).toBe(mosaic.medium);
    expect(layoutForSize(mosaic, "medium", "desktop")).toBeUndefined();
  });

  it("resolves branding", () => {
    const banner: TileContent = {
      wide: { layout: "banner", image, caption: { kind: "body", body: "x" } },
      branding: "name",
    };
    expect(resolveBranding(content, "small", "phone")).toBe("none");
    expect(resolveBranding(content, "wide", "desktop")).toBe("name");
    expect(resolveBranding(banner, "wide", "desktop")).toBe("logo");
    expect(resolveBranding(banner, "wide", "phone")).toBe("none");
    expect(resolveBranding({ ...content, branding: "logo" }, "wide", "phone")).toBe("name");
    expect(resolveBranding({ wide: { layout: "body", body: "x" } }, "wide", "desktop")).toBe("logo");
  });

  it("summarizes visible text for the accessible name", () => {
    expect(layoutSummary({ layout: "heading-lines", heading: " Lunch ", lines: ["Noon", "", "Cafe  Rio"] })).toBe(
      "Lunch, Noon, Cafe Rio",
    );
    expect(layoutSummary({ layout: "block", block: "12", label: "Tasks" })).toBe("12 Tasks");
    expect(layoutSummary({ layout: "peek-image", image, back: { kind: "body", body: "Beach day" } })).toBe("Beach day");
    expect(layoutSummary({ layout: "image-collection", images: [image, { src: "/b.png", alt: "Hills" }] })).toBe(
      "Coast, Hills",
    );
    expect(layoutSummary({ layout: "columns", heading: "Scores", rows: [["Home", "3"]], split: "even" })).toBe(
      "Scores, Home 3",
    );
  });

  it("includes descriptions of informative images alongside text", () => {
    expect(layoutSummary({ layout: "banner", image, caption: { kind: "lines", lines: ["Boarding now"] } })).toBe(
      "Boarding now, Coast",
    );
    const thumbnail = { layout: "thumbnail", image, text: { kind: "lines", lines: ["Boarding now"] } } as const;
    expect(layoutSummary(thumbnail)).toBe("Boarding now, Coast");
    expect(layoutSummary(thumbnail, { formFactor: "phone" })).toBe("Boarding now");
  });

  it("treats an explicitly undefined caption as an image-only collection", () => {
    const collection = validateTileContent({
      large: { layout: "image-collection", images: [image], caption: undefined },
      branding: "name",
    });
    const layout = layoutForSize(collection, "large", "desktop");
    assert(layout);
    expect(resolveBranding(collection, "large", "desktop")).toBe("name");
    expect(layoutSummary(layout)).toBe("Coast");
  });

  it("summarizes the requested face of a peek", () => {
    const peek = {
      layout: "peek-image",
      image,
      thumbnail: { src: "/map.png", alt: "Map of the harbor" },
      back: { kind: "heading-body", heading: "Ferry", body: "Pier 52" },
    } as const;
    expect(layoutSummary(peek, { side: "front" })).toBe("Coast");
    expect(layoutSummary(peek, { side: "back" })).toBe("Ferry, Pier 52, Map of the harbor");
    expect(layoutSummary(peek, { side: "back", formFactor: "phone" })).toBe("Ferry, Pier 52");
  });

  it("recognizes peek layouts", () => {
    expect(isPeekLayout({ layout: "peek-banner", image, back: { kind: "body", body: "x" } })).toBe(true);
    expect(isPeekLayout({ layout: "image", image })).toBe(false);
  });
});

describe("phone tiles", () => {
  it("validates styles", () => {
    expect(() => validatePhoneTile({ style: "cycle", images: Array.from({ length: 10 }, () => image) })).toThrow(
      "up to nine",
    );
    expect(() => validatePhoneTile({ style: "iconic", lines: ["a", "b", "c", "d"] })).toThrow("three lines");
    expect(() => validatePhoneTile({ style: "flip", count: -1 })).toThrow("whole number");
    expect(() => validatePhoneTile({ style: "flip", lines: [] })).toThrow('Unknown field "lines"');
    expect(() => validatePhoneTile({ style: "spin" })).toThrow("flip, cycle or iconic");
    expect(() => validatePhoneTile({ style: "flip", smallImage: { src: " " } })).toThrow("needs a src");
    expect(() => validatePhoneTile({ style: "flip", back: { image: { src: "/photo", alt: 1 } } })).toThrow(
      "back.image.alt",
    );
  });

  it("only flips when the back has content at the current size", () => {
    const tile = { style: "flip", back: { body: " " }, wideBack: { image } } as const;
    expect(phoneFlipBack(tile, "small")).toBeUndefined();
    expect(phoneFlipBack(tile, "medium")).toBeUndefined();
    expect(phoneFlipBack(tile, "wide")?.image).toBe(image);
    expect(phoneTileSummary(tile, "wide", { side: "back", cycleIndex: 0 })).toBe("Coast");
  });

  it("applies changes and clears fields", () => {
    const tile: PhoneTile = { style: "flip", title: "Mail", count: 3, back: { body: "Hi" } };
    expect(updatePhoneTile(tile, { style: "flip", count: null, title: "Inbox" })).toEqual({
      style: "flip",
      title: "Inbox",
      back: { body: "Hi" },
    });
    expect(() => updatePhoneTile(tile, { style: "cycle" })).toThrow("cannot become");
    expect(updatePhoneTile(undefined, { style: "cycle", title: "Photos" })).toEqual({
      style: "cycle",
      title: "Photos",
      images: [],
    });
  });

  it("clamps counts, checks colors and summarizes", () => {
    expect([phoneTileCount(), phoneTileCount(0), phoneTileCount(7), phoneTileCount(150)]).toEqual([0, 0, 7, 99]);
    expect(opaqueTileColor("#524742")).toBe("#524742");
    expect(opaqueTileColor("#AbC")).toBe("#aabbcc");
    expect(opaqueTileColor("#80524742")).toBeUndefined();
    const flip: PhoneTile = {
      style: "flip",
      title: "Mail",
      back: { title: "Ann", body: "Lunch?" },
      wideBack: { body: "Lunch at noon?" },
    };
    expect(phoneTileSummary(flip, "medium")).toBe("Mail, Lunch?, Ann");
    expect(phoneTileSummary(flip, "wide")).toBe("Mail, Lunch at noon?, Ann");
    expect(phoneTileSummary(flip, "small")).toBe("");
    expect(phoneTileSummary({ style: "iconic", title: "Mail", lines: ["Ann", "Lunch"] }, "wide")).toBe(
      "Mail, Ann, Lunch",
    );
    expect(
      phoneTileSummary(
        { style: "iconic", title: "Mail", icon: image, smallIcon: { src: "/mail", alt: "Envelope" }, lines: ["Ann"] },
        "wide",
        { side: "front", cycleIndex: 0 },
      ),
    ).toBe("Mail, Ann, Envelope");
  });
});
