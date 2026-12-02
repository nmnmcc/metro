import { describe, expect, it } from "vitest";

import { accentNames, accentColors } from "./accents.js";
import { contrast, ensureContrast, parseHex, toHex } from "./color.js";
import { accentTokens, canvasColor } from "./palette.js";

describe("color", () => {
  it("parses and prints hex colors", () => {
    expect(toHex(parseHex("#0050EF"))).toBe("#0050ef");
    expect(toHex(parseHex("fff"))).toBe("#ffffff");
    expect(() => parseHex("blue")).toThrow(TypeError);
  });

  it("computes WCAG contrast", () => {
    expect(contrast(parseHex("#000"), parseHex("#fff"))).toBeCloseTo(21, 5);
    expect(contrast(parseHex("#777"), parseHex("#fff"))).toBeCloseTo(4.48, 2);
  });

  it("raises contrast along lightness only as far as needed", () => {
    const fixed = ensureContrast(parseHex("#0050ef"), parseHex("#000000"), 4.5);
    expect(contrast(fixed, parseHex("#000000"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(fixed, parseHex("#000000"))).toBeLessThan(5.2);
  });

  it("chooses the endpoint that can reach the requested contrast on a midtone", () => {
    const background = parseHex("#647a77");
    const fixed = ensureContrast(background, background, 4.59);
    expect(contrast(fixed, background)).toBeGreaterThanOrEqual(4.59);
  });
});

describe("accentTokens", () => {
  it.each(
    accentNames.flatMap((name) =>
      (
        [
          ["light", ["#fff", "#e6e6e6", "#d4d4d4"]],
          ["dark", ["#282828", "#303030", "#3e3e3e"]],
        ] as const
      ).flatMap(([theme, surfaces]) =>
        (["desktop", "phone"] as const).map((platform) => [name, theme, platform, surfaces] as const),
      ),
    ),
  )("%s keeps 4.5:1 for labels in %s / %s", (name, theme, platform, surfaces) => {
    const tokens = accentTokens(name, theme, platform);
    expect(tokens["--metro-accent"]).toBe(accentColors[name]);
    for (const surface of [...surfaces, canvasColor(theme, platform)]) {
      expect(contrast(parseHex(tokens["--metro-accent-text"]), parseHex(surface))).toBeGreaterThanOrEqual(4.5);
    }
    for (const fill of ["--metro-accent", "--metro-accent-hover", "--metro-accent-pressed"] as const) {
      expect(contrast(parseHex(tokens["--metro-on-accent"]), parseHex(tokens[fill]))).toBeGreaterThanOrEqual(4.5);
    }
  });
});
