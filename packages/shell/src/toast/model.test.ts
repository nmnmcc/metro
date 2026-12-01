import { describe, expect, it } from "vitest";

import { parseToastContent, phoneToastText, toastAnnouncement, toastLayout, toastLines } from "./model.js";

describe("toast layout", () => {
  it("derives the layout from the fields", () => {
    expect(toastLayout({ title: "Done" })).toBe("message");
    expect(toastLayout({ title: "Photos", body: "3 new" })).toBe("title-and-body");
    expect(toastLayout({ title: "Photos", body: "3 new", detail: "Coast" })).toBe("title-and-lines");
    expect(toastLayout({ title: "Photos", body: "3 new", layout: "wrapped-title" })).toBe("wrapped-title");
  });

  it("arranges text within three lines", () => {
    expect(toastLines({ title: "Upload finished", body: "and synced" })).toEqual([
      { part: "title", text: "Upload finished", emphasis: true, lines: 1 },
      { part: "body", text: "and synced", emphasis: false, lines: 2 },
    ]);
    expect(toastLines({ title: "Upload finished", layout: "message", body: "now" })).toEqual([
      { part: "message", text: "Upload finished now", emphasis: false, lines: 3 },
    ]);
    expect(toastLines({ title: "A long album name", body: "Shared", layout: "wrapped-title" })).toEqual([
      { part: "title", text: "A long album name", emphasis: true, lines: 2 },
      { part: "body", text: "Shared", emphasis: false, lines: 1 },
    ]);
    expect(toastLines({ title: "Library", body: "Coast", detail: "Hills" })).toEqual([
      { part: "title", text: "Library", emphasis: true, lines: 1 },
      { part: "body", text: "Coast", emphasis: false, lines: 1 },
      { part: "detail", text: "Hills", emphasis: false, lines: 1 },
    ]);
    expect(toastLines({ title: "Library", layout: "title-and-lines" })).toEqual([
      { part: "title", text: "Library", emphasis: true, lines: 1 },
    ]);
  });

  it("joins the phone line and the announcement", () => {
    expect(phoneToastText({ title: "Photos", body: "3 new", detail: "Coast" })).toEqual({
      title: "Photos",
      text: "3 new Coast",
    });
    expect(toastAnnouncement({ title: "Photos", body: "3 new" })).toBe("Photos. 3 new");
  });
});

describe("parseToastContent", () => {
  it("accepts valid toasts and drops unknown fields", () => {
    expect(
      parseToastContent({
        title: "Photos",
        body: "3 new",
        image: { src: "/a.png", alt: "Coast" },
        duration: "long",
        launch: "photo=1",
        extra: 1,
      }),
    ).toEqual({
      title: "Photos",
      body: "3 new",
      image: { src: "/a.png", alt: "Coast" },
      duration: "long",
      launch: "photo=1",
    });
  });

  it.each([
    ["not an object", null],
    ["no title", { body: "x" }],
    ["a blank title", { title: " " }],
    ["a number body", { title: "a", body: 1 }],
    ["an unknown layout", { title: "a", layout: "grid" }],
    ["an unknown duration", { title: "a", duration: "forever" }],
    ["an image without alt", { title: "a", image: { src: "/a.png" } }],
  ])("rejects %s", (_, value) => {
    expect(() => parseToastContent(value)).toThrow(TypeError);
  });
});
