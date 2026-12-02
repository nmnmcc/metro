/**
 * The live tile content model: what a tile shows at each size, as typed Metro tile layouts.
 *
 * Sizes (desktop 1 unit = 1 CSS px at 100 %, phone 1 unit = 1.4 phone px):
 * - `small` 70 × 70 desktop (logo and badge only) / 99 × 99 phone
 * - `medium` 150 × 150 desktop / 210 × 210 phone
 * - `wide` 310 × 150 desktop / 432 × 210 phone
 * - `large` 310 × 310, desktop only
 */
import { isOneOf, isRecord } from "../shared/guards.js";

/** Tile sizes as the user picks them on Start. */
export type TileSize = "small" | "medium" | "wide" | "large";

/** Where the tile is shown: Start on a PC or tablet, or the phone's Start screen. */
export type FormFactor = "desktop" | "phone";

/** An image on a tile. `alt` describes images that carry information (it joins the tile's accessible name). */
export interface TileImage {
  readonly src: string;
  readonly alt?: string;
}

/** A group of text fields; used on its own and on the back of peek tiles, list items and thumbnails. */
export type TileText =
  /** A heading in larger text over lines that do not wrap. */
  | { readonly kind: "heading-lines"; readonly heading: string; readonly lines: readonly string[] }
  /** A heading in larger text over a body that wraps. */
  | { readonly kind: "heading-body"; readonly heading: string; readonly body: string }
  /** Lines of regular text that do not wrap. */
  | { readonly kind: "lines"; readonly lines: readonly string[] }
  /** One body of regular text that wraps. */
  | { readonly kind: "body"; readonly body: string }
  /** One body of larger text that wraps. */
  | { readonly kind: "large-body"; readonly body: string };

/** Two columns of short strings: equal columns, or label/value pairs with a wide or narrow label column. */
export interface ColumnsLayout {
  readonly layout: "columns";
  readonly heading?: string;
  readonly rows: readonly (readonly [string, string])[];
  readonly split: "even" | "wide-label" | "narrow-label";
}

type Text<K extends TileText["kind"]> = Extract<TileText, { kind: K }>;
type Flat<K extends TileText["kind"], L extends string> = { readonly layout: L } & Omit<Text<K>, "kind">;

/** Phone small tile layouts (the desktop small tile shows only its logo and badge). */
export type SmallTileLayout =
  | { readonly layout: "image"; readonly image: TileImage }
  | { readonly layout: "icon"; readonly icon: TileImage };

export type MediumTileLayout =
  | Flat<"heading-lines", "heading-lines">
  | Flat<"heading-body", "heading-body">
  | Flat<"lines", "lines">
  | Flat<"body", "body">
  /** A large number over a short label. */
  | { readonly layout: "block"; readonly block: string; readonly label: string }
  | { readonly layout: "image"; readonly image: TileImage }
  /** An image that slides away to reveal text (desktop) or flips over to it (phone). */
  | { readonly layout: "peek-image"; readonly image: TileImage; readonly back: TileText }
  /** Phone: a three-by-three mosaic. */
  | { readonly layout: "image-collection"; readonly images: readonly TileImage[] }
  /** Phone: an icon with the badge beside it. */
  | { readonly layout: "icon"; readonly icon: TileImage };

export type WideTileLayout =
  | Flat<"heading-lines", "heading-lines">
  | Flat<"heading-body", "heading-body">
  | Flat<"lines", "lines">
  | Flat<"body", "body">
  | Flat<"large-body", "large-body">
  | ColumnsLayout
  /** Lines at the start, a large number and short label at the end. */
  | {
      readonly layout: "block-lines";
      readonly block: string;
      readonly label: string;
      readonly lines: readonly string[];
    }
  /** A wrapping body at the start, a large number and short label at the end. */
  | { readonly layout: "block-body"; readonly block: string; readonly label: string; readonly body: string }
  | { readonly layout: "image"; readonly image: TileImage }
  /** One large and up to four small images. */
  | { readonly layout: "image-collection"; readonly images: readonly TileImage[] }
  /** An image across the top with a caption band below. */
  | { readonly layout: "banner"; readonly image: TileImage; readonly caption: Text<"body"> | Text<"lines"> }
  /** A small square image at the start beside text. */
  | { readonly layout: "thumbnail"; readonly image: TileImage; readonly text: TileText }
  /** A small portrait image at the end beside a heading and body. */
  | {
      readonly layout: "thumbnail-portrait";
      readonly image: TileImage;
      readonly heading: string;
      readonly body: string;
    }
  | {
      readonly layout: "peek-image";
      readonly image: TileImage;
      readonly back: TileText;
      readonly thumbnail?: TileImage;
    }
  | {
      readonly layout: "peek-collection";
      readonly images: readonly TileImage[];
      readonly back: TileText;
      readonly thumbnail?: TileImage;
    }
  /** A banner image that slides away to reveal text. */
  | { readonly layout: "peek-banner"; readonly image: TileImage; readonly back: Text<"body"> | Text<"lines"> }
  /** Phone: heading and two lines with the icon and badge in the corner. */
  | {
      readonly layout: "icon-text";
      readonly icon: TileImage;
      readonly heading?: string;
      readonly lines?: readonly string[];
    };

export type LargeTileLayout =
  | Flat<"heading-lines", "heading-lines">
  | Flat<"lines", "lines">
  | ColumnsLayout
  /** A wrapping heading, two subheadings and two lines. */
  | {
      readonly layout: "headline";
      readonly heading: string;
      readonly subheadings: readonly string[];
      readonly lines: readonly string[];
    }
  /** Up to three stacked items. */
  | { readonly layout: "list"; readonly items: readonly TileText[] }
  /** A wrapping heading over two lines; details beside a large number and label. */
  | {
      readonly layout: "block-summary";
      readonly heading: string;
      readonly lines: readonly string[];
      readonly details: readonly string[];
      readonly block: string;
      readonly label: string;
    }
  /** A large number, two headings and details over a background image. */
  | {
      readonly layout: "block-image";
      readonly image: TileImage;
      readonly block: string;
      readonly headings: readonly string[];
      readonly details: readonly string[];
    }
  | { readonly layout: "image"; readonly image: TileImage }
  /** One large image over a row of four small images, with an optional caption band. */
  | {
      readonly layout: "image-collection";
      readonly images: readonly TileImage[];
      readonly caption?: Text<"body"> | Text<"lines">;
    }
  | { readonly layout: "banner"; readonly image: TileImage; readonly caption: Text<"body"> | Text<"lines"> }
  /** Text over a full-tile image (a scrim keeps it legible). */
  | {
      readonly layout: "overlay";
      readonly image: TileImage;
      readonly heading?: string;
      readonly text?: Text<"body"> | Text<"lines">;
    }
  /** Up to three rows of a small image beside text, optionally under a heading. */
  | {
      readonly layout: "thumbnail-list";
      readonly heading?: string;
      readonly placement?: "start" | "end";
      readonly items: readonly { readonly image: TileImage; readonly text: TileText }[];
    }
  /** A small image over a heading, a wrapping body and a line. */
  | {
      readonly layout: "thumbnail-summary";
      readonly image: TileImage;
      readonly heading: string;
      readonly body: string;
      readonly line?: string;
    };

/** How a tile shows the app's brand in its lower corner. */
export type TileBranding = "none" | "logo" | "name";

/** Tile content for every size it supports; a size without content keeps the tile's previous or default face. */
export interface TileContent {
  readonly small?: SmallTileLayout;
  readonly medium?: MediumTileLayout;
  readonly wide?: WideTileLayout;
  readonly large?: LargeTileLayout;
  /** Default `logo`. Small tiles never show branding. */
  readonly branding?: TileBranding;
  /** BCP 47 language of the text. */
  readonly lang?: string;
}

export type TileLayout = SmallTileLayout | MediumTileLayout | WideTileLayout | LargeTileLayout;

/** A content error. `path` locates the field, for example, `wide.lines[5]`. */
export interface TileContentError extends Error {
  readonly name: "TileContentError";
  readonly path: string;
}

/** Creates a `TileContentError`. */
export function tileContentError(message: string, path: string): TileContentError {
  return Object.assign(new Error(`${path}: ${message}`), { name: "TileContentError" as const, path });
}

/** `true` for errors from content validation. */
export function isTileContentError(error: unknown): error is TileContentError {
  return (
    error instanceof Error && error.name === "TileContentError" && "path" in error && typeof error.path === "string"
  );
}

/** Line limits per text kind and size; wrapping kinds give their maximum wrapped lines. */
export const textLimits: Readonly<
  Record<
    "medium" | "wide" | "large" | "list" | "thumbnail-list" | "peek-wide",
    Readonly<Record<TileText["kind"], number>>
  >
> = {
  medium: { "heading-lines": 3, "heading-body": 3, lines: 4, body: 4, "large-body": 0 },
  wide: { "heading-lines": 4, "heading-body": 4, lines: 5, body: 5, "large-body": 3 },
  "peek-wide": { "heading-lines": 4, "heading-body": 4, lines: 5, body: 5, "large-body": 3 },
  large: { "heading-lines": 9, "heading-body": 0, lines: 11, body: 0, "large-body": 0 },
  list: { "heading-lines": 2, "heading-body": 2, lines: 0, body: 3, "large-body": 0 },
  "thumbnail-list": { "heading-lines": 2, "heading-body": 2, lines: 2, body: 3, "large-body": 0 },
};

/** Layouts that exist only on the desktop; on the phone the tile shows its default face instead. */
const desktopOnly: ReadonlySet<string> = new Set(["columns"]);
/** Layouts that exist only on the phone. */
const phoneOnly: ReadonlySet<string> = new Set(["icon", "icon-text"]);
/** Layouts whose text band sits beside the logo: `name` branding reverts to `logo` (desktop) or `none` (phone). */
const logoOnly: ReadonlySet<string> = new Set(["banner", "peek-banner", "image-collection"]);

type Limits = Readonly<Record<TileText["kind"], number>>;
type Fields = Readonly<Record<string, unknown>>;

const textKinds: readonly TileText["kind"][] = ["heading-lines", "heading-body", "lines", "body", "large-body"];
const splits: readonly ColumnsLayout["split"][] = ["even", "wide-label", "narrow-label"];
const placements: readonly ("start" | "end")[] = ["start", "end"];
const sizes: readonly TileSize[] = ["small", "medium", "wide", "large"];
const brandings: readonly TileBranding[] = ["none", "logo", "name"];

function assertString(value: unknown, path: string, { optional = false } = {}): void {
  if (value === undefined && optional) return;
  if (typeof value !== "string") throw tileContentError("Expected text", path);
}

/** Checks the image and its optional accessible description in incoming tile data. */
export function assertTileImage(value: unknown, path: string): void {
  if (!isRecord(value)) throw tileContentError("Expected an image { src, alt? }", path);
  const { src } = value;
  if (typeof src !== "string" || src.trim() === "") throw tileContentError("An image needs a src", `${path}.src`);
  assertString(value["alt"], `${path}.alt`, { optional: true });
}

function assertList(value: unknown, path: string, max: number, min = 0): readonly unknown[] {
  if (!Array.isArray(value)) throw tileContentError("Expected a list", path);
  if (value.length > max)
    throw tileContentError(`At most ${max} ${max === 1 ? "entry" : "entries"} fit, not ${value.length}`, path);
  if (value.length < min)
    throw tileContentError(`At least ${min} ${min === 1 ? "entry is" : "entries are"} needed`, path);
  return value;
}

function assertStrings(value: unknown, path: string, max: number): void {
  assertList(value, path, max).forEach((line, index) => {
    assertString(line, `${path}[${index}]`);
  });
}

function assertImages(value: unknown, path: string, max: number): void {
  assertList(value, path, max, 1).forEach((image, index) => {
    assertTileImage(image, `${path}[${index}]`);
  });
}

function assertText(
  value: unknown,
  path: string,
  limits: Limits,
  allowed: readonly TileText["kind"][] = textKinds,
): void {
  if (!isRecord(value)) throw tileContentError("Expected a text group", path);
  const { kind } = value;
  if (!isOneOf(allowed, kind) || limits[kind] === 0) {
    const kinds = allowed.filter((entry) => limits[entry] > 0);
    throw tileContentError(`"${String(kind)}" does not fit here; use ${kinds.join(", ")}`, `${path}.kind`);
  }
  if (kind === "heading-lines" || kind === "heading-body") assertString(value["heading"], `${path}.heading`);
  if (kind === "heading-lines" || kind === "lines") assertStrings(value["lines"], `${path}.lines`, limits[kind]);
  if (kind === "heading-body" || kind === "body" || kind === "large-body") assertString(value["body"], `${path}.body`);
}

/** Checks a text-only layout, whose fields are those of the text group its name matches. */
function assertFlat(limits: Limits): LayoutCheck {
  return (layout, path) => {
    assertText({ ...layout, kind: layout["layout"] }, path, limits);
  };
}

function assertColumns(rowsWithHeading: number, rowsWithout: number): LayoutCheck {
  return (layout, path) => {
    assertString(layout["heading"], `${path}.heading`, { optional: true });
    const max = layout["heading"] === undefined ? rowsWithout : rowsWithHeading;
    assertList(layout["rows"], `${path}.rows`, max, 1).forEach((row, index) => {
      if (!Array.isArray(row) || row.length !== 2)
        throw tileContentError("A row is a [label, value] pair", `${path}.rows[${index}]`);
      assertString(row[0], `${path}.rows[${index}][0]`);
      assertString(row[1], `${path}.rows[${index}][1]`);
    });
    if (!isOneOf(splits, layout["split"])) {
      throw tileContentError('"split" must be even, wide-label or narrow-label', `${path}.split`);
    }
  };
}

const caption = ["body", "lines"] as const;
const captionLimits: Limits = { "heading-lines": 0, "heading-body": 0, lines: 2, body: 2, "large-body": 0 };

type LayoutCheck = (layout: Fields, path: string) => void;

const imageLayout: LayoutCheck = (layout, path) => {
  assertTileImage(layout["image"], `${path}.image`);
};
const iconLayout: LayoutCheck = (layout, path) => {
  assertTileImage(layout["icon"], `${path}.icon`);
};
const collection: LayoutCheck = (layout, path) => {
  assertImages(layout["images"], `${path}.images`, 5);
};
const banner: LayoutCheck = (layout, path) => {
  assertTileImage(layout["image"], `${path}.image`);
  assertText(layout["caption"], `${path}.caption`, captionLimits, caption);
};
const block = (layout: Fields, path: string): void => {
  assertString(layout["block"], `${path}.block`);
  assertString(layout["label"], `${path}.label`);
};
const widePeek: LayoutCheck = (layout, path) => {
  if (layout["thumbnail"] === undefined) {
    assertText(layout["back"], `${path}.back`, textLimits["peek-wide"]);
  } else {
    assertTileImage(layout["thumbnail"], `${path}.thumbnail`);
    assertText(layout["back"], `${path}.back`, textLimits.wide, ["heading-body", "large-body"]);
  }
};

/** The layouts each size takes, and the checks for their fields. */
const layoutChecks: Readonly<Record<TileSize, Readonly<Record<string, LayoutCheck>>>> = {
  small: { image: imageLayout, icon: iconLayout },
  medium: {
    "heading-lines": assertFlat(textLimits.medium),
    "heading-body": assertFlat(textLimits.medium),
    lines: assertFlat(textLimits.medium),
    body: assertFlat(textLimits.medium),
    block,
    image: imageLayout,
    "peek-image": (layout, path) => {
      assertTileImage(layout["image"], `${path}.image`);
      assertText(layout["back"], `${path}.back`, textLimits.medium);
    },
    "image-collection": collection,
    icon: iconLayout,
  },
  wide: {
    "heading-lines": assertFlat(textLimits.wide),
    "heading-body": assertFlat(textLimits.wide),
    lines: assertFlat(textLimits.wide),
    body: assertFlat(textLimits.wide),
    "large-body": assertFlat(textLimits.wide),
    columns: assertColumns(4, 5),
    "block-lines": (layout, path) => {
      assertStrings(layout["lines"], `${path}.lines`, 4);
      block(layout, path);
    },
    "block-body": (layout, path) => {
      assertString(layout["body"], `${path}.body`);
      block(layout, path);
    },
    image: imageLayout,
    "image-collection": collection,
    banner,
    thumbnail: (layout, path) => {
      assertTileImage(layout["image"], `${path}.image`);
      assertText(layout["text"], `${path}.text`, textLimits.wide);
    },
    "thumbnail-portrait": (layout, path) => {
      assertTileImage(layout["image"], `${path}.image`);
      assertString(layout["heading"], `${path}.heading`);
      assertString(layout["body"], `${path}.body`);
    },
    "peek-image": (layout, path) => {
      assertTileImage(layout["image"], `${path}.image`);
      widePeek(layout, path);
    },
    "peek-collection": (layout, path) => {
      assertImages(layout["images"], `${path}.images`, 5);
      widePeek(layout, path);
    },
    "peek-banner": (layout, path) => {
      assertTileImage(layout["image"], `${path}.image`);
      assertText(layout["back"], `${path}.back`, { ...captionLimits, lines: 5, body: 5 }, caption);
    },
    "icon-text": (layout, path) => {
      iconLayout(layout, path);
      assertString(layout["heading"], `${path}.heading`, { optional: true });
      if (layout["lines"] !== undefined) assertStrings(layout["lines"], `${path}.lines`, 2);
    },
  },
  large: {
    "heading-lines": assertFlat(textLimits.large),
    lines: assertFlat(textLimits.large),
    columns: assertColumns(9, 11),
    headline: (layout, path) => {
      assertString(layout["heading"], `${path}.heading`);
      assertStrings(layout["subheadings"], `${path}.subheadings`, 2);
      assertStrings(layout["lines"], `${path}.lines`, 2);
    },
    list: (layout, path) => {
      assertList(layout["items"], `${path}.items`, 3, 1).forEach((item, index) => {
        assertText(item, `${path}.items[${index}]`, textLimits.list);
      });
    },
    "block-summary": (layout, path) => {
      assertString(layout["heading"], `${path}.heading`);
      assertStrings(layout["lines"], `${path}.lines`, 2);
      assertStrings(layout["details"], `${path}.details`, 4);
      block(layout, path);
    },
    "block-image": (layout, path) => {
      assertTileImage(layout["image"], `${path}.image`);
      assertString(layout["block"], `${path}.block`);
      assertStrings(layout["headings"], `${path}.headings`, 2);
      assertStrings(layout["details"], `${path}.details`, 4);
    },
    image: imageLayout,
    "image-collection": (layout, path) => {
      collection(layout, path);
      if (layout["caption"] !== undefined) assertText(layout["caption"], `${path}.caption`, captionLimits, caption);
    },
    banner,
    overlay: (layout, path) => {
      assertTileImage(layout["image"], `${path}.image`);
      assertString(layout["heading"], `${path}.heading`, { optional: true });
      if (layout["text"] !== undefined)
        assertText(layout["text"], `${path}.text`, { ...captionLimits, lines: 3, body: 3 }, caption);
      if (layout["heading"] === undefined && layout["text"] === undefined)
        throw tileContentError("An overlay needs a heading or text", path);
    },
    "thumbnail-list": (layout, path) => {
      assertString(layout["heading"], `${path}.heading`, { optional: true });
      if (layout["placement"] !== undefined && !isOneOf(placements, layout["placement"])) {
        throw tileContentError('"placement" must be start or end', `${path}.placement`);
      }
      assertList(layout["items"], `${path}.items`, 3, 1).forEach((item, index) => {
        const entry = isRecord(item) ? item : {};
        assertTileImage(entry["image"], `${path}.items[${index}].image`);
        assertText(entry["text"], `${path}.items[${index}].text`, textLimits["thumbnail-list"]);
      });
    },
    "thumbnail-summary": (layout, path) => {
      assertTileImage(layout["image"], `${path}.image`);
      assertString(layout["heading"], `${path}.heading`);
      assertString(layout["body"], `${path}.body`);
      assertString(layout["line"], `${path}.line`, { optional: true });
    },
  },
};

function assertLayout(size: TileSize, value: unknown, path: string): void {
  if (!isRecord(value)) throw tileContentError("Expected a layout", path);
  const name = value["layout"];
  const checks = layoutChecks[size];
  const check = typeof name === "string" && Object.hasOwn(checks, name) ? checks[name] : undefined;
  if (!check) throw tileContentError(`"${String(name)}" is not a ${size} tile layout`, `${path}.layout`);
  check(value, path);
}

function assertTileContent(value: unknown): asserts value is TileContent {
  if (!isRecord(value)) throw tileContentError("Expected tile content", "content");
  for (const key of Object.keys(value)) {
    if (!isOneOf(sizes, key) && key !== "branding" && key !== "lang") {
      throw tileContentError(`Unknown field "${key}"`, "content");
    }
  }
  if (!sizes.some((size) => value[size] !== undefined))
    throw tileContentError("Give content for at least one size", "content");
  for (const size of sizes) if (value[size] !== undefined) assertLayout(size, value[size], size);
  if (value["branding"] !== undefined && !isOneOf(brandings, value["branding"])) {
    throw tileContentError('"branding" must be none, logo or name', "branding");
  }
  assertString(value["lang"], "lang", { optional: true });
}

/**
 * Validates tile content from any source (code, storage, a feed): known layouts per size, required fields, images
 * with a `src`, and no more lines, rows, items or images than the layout shows. Returns the content typed, or
 * throws a `TileContentError` that names the field.
 */
export function validateTileContent(value: unknown): TileContent {
  assertTileContent(value);
  return value;
}

/**
 * The layout a tile of `size` shows on a form factor, or `undefined` (the tile keeps its previous or default
 * face): the desktop small tile shows no content and the desktop has no phone icon layouts or medium mosaic;
 * the phone has no large tile and no column layouts.
 */
export function layoutForSize(content: TileContent, size: TileSize, formFactor: FormFactor): TileLayout | undefined {
  const layout = content[size];
  if (!layout) return undefined;
  if (formFactor === "desktop") {
    if (size === "small" || phoneOnly.has(layout.layout) || (size === "medium" && layout.layout === "image-collection"))
      return undefined;
  } else if (size === "large" || desktopOnly.has(layout.layout)) {
    return undefined;
  }
  return layout;
}

/**
 * The branding a layout shows: small tiles none; `name` reverts to `logo` where the caption band sits beside the
 * logo; on the phone (no small logo) `logo` shows the name, and logo-only layouts show none.
 */
export function resolveBranding(content: TileContent, size: TileSize, formFactor: FormFactor): TileBranding {
  const layout = content[size];
  if (size === "small" || !layout) return "none";
  const requested = content.branding ?? "logo";
  const captioned =
    logoOnly.has(layout.layout) &&
    (layout.layout !== "image-collection" || imageCollectionCaption(layout) !== undefined);
  if (formFactor === "phone") return requested === "none" || captioned ? "none" : "name";
  return requested === "name" && captioned ? "logo" : requested;
}

/** The caption accompanying a collection where the layout supports one. */
export function imageCollectionCaption(
  layout: Extract<TileLayout, { layout: "image-collection" }>,
): Text<"body"> | Text<"lines"> | undefined {
  return "caption" in layout ? layout.caption : undefined;
}

/** `true` for layouts that alternate between a front and a back face. */
export function isPeekLayout(layout: TileLayout): boolean {
  return layout.layout.startsWith("peek-");
}

const clean = (value: string | undefined): string => value?.replaceAll(/\s+/gu, " ").trim() ?? "";

/** A text-only layout: its fields are those of the text group its name matches. */
export type TextLayout = Extract<TileLayout, { readonly layout: TileText["kind"] }>;

/** The text group a text-only layout shows. */
export function layoutText(layout: TextLayout): TileText {
  switch (layout.layout) {
    case "heading-lines":
      return { kind: layout.layout, heading: layout.heading, lines: layout.lines };
    case "heading-body":
      return { kind: layout.layout, heading: layout.heading, body: layout.body };
    case "lines":
      return { kind: layout.layout, lines: layout.lines };
    case "body":
    case "large-body":
      return { kind: layout.layout, body: layout.body };
  }
}

function textSummary(text: TileText): string[] {
  switch (text.kind) {
    case "heading-lines":
      return [text.heading, ...text.lines];
    case "heading-body":
      return [text.heading, text.body];
    case "lines":
      return [...text.lines];
    case "body":
    case "large-body":
      return [text.body];
  }
}

/**
 * The text and image descriptions of a tile face, in reading order. A peek uses its content side by default.
 */
export function layoutSummary(
  layout: TileLayout,
  { side = "back", formFactor = "desktop" }: { side?: "front" | "back"; formFactor?: FormFactor } = {},
): string {
  const parts: string[] = [];
  const images: (TileImage | undefined)[] = [];
  switch (layout.layout) {
    case "heading-lines":
    case "heading-body":
    case "lines":
    case "body":
    case "large-body":
      parts.push(...textSummary(layoutText(layout)));
      break;
    case "columns":
      parts.push(layout.heading ?? "", ...layout.rows.map(([label, value]) => `${clean(label)} ${clean(value)}`));
      break;
    case "block":
      parts.push(`${clean(layout.block)} ${clean(layout.label)}`);
      break;
    case "block-lines":
      parts.push(...layout.lines, `${clean(layout.block)} ${clean(layout.label)}`);
      break;
    case "block-body":
      parts.push(layout.body, `${clean(layout.block)} ${clean(layout.label)}`);
      break;
    case "headline":
      parts.push(layout.heading, ...layout.subheadings, ...layout.lines);
      break;
    case "list":
      for (const item of layout.items) parts.push(...textSummary(item));
      break;
    case "block-summary":
      parts.push(layout.heading, ...layout.lines, ...layout.details, `${clean(layout.block)} ${clean(layout.label)}`);
      break;
    case "block-image":
      parts.push(layout.block, ...layout.headings, ...layout.details);
      images.push(layout.image);
      break;
    case "image":
      images.push(layout.image);
      break;
    case "image-collection": {
      const text = imageCollectionCaption(layout);
      if (text) parts.push(...textSummary(text));
      images.push(...layout.images);
      break;
    }
    case "banner":
      parts.push(...textSummary(layout.caption));
      images.push(layout.image);
      break;
    case "overlay":
      parts.push(layout.heading ?? "");
      if (layout.text) parts.push(...textSummary(layout.text));
      images.push(layout.image);
      break;
    case "thumbnail":
      parts.push(...textSummary(layout.text));
      if (formFactor === "desktop") images.push(layout.image);
      break;
    case "thumbnail-portrait":
      parts.push(layout.heading, layout.body);
      if (formFactor === "desktop") images.push(layout.image);
      break;
    case "thumbnail-list":
      parts.push(layout.heading ?? "");
      for (const item of layout.items) {
        parts.push(...textSummary(item.text));
        images.push(item.image);
      }
      break;
    case "thumbnail-summary":
      parts.push(layout.heading, layout.body, layout.line ?? "");
      images.push(layout.image);
      break;
    case "icon":
      images.push(layout.icon);
      break;
    case "icon-text":
      parts.push(layout.heading ?? "", ...(layout.lines ?? []));
      images.push(layout.icon);
      break;
    case "peek-image":
    case "peek-collection":
    case "peek-banner":
      if (side === "back") {
        parts.push(...textSummary(layout.back));
        if (formFactor === "desktop" && "thumbnail" in layout) images.push(layout.thumbnail);
      } else if (layout.layout === "peek-collection") {
        images.push(...layout.images);
      } else {
        images.push(layout.image);
      }
      break;
  }
  return [...parts, ...images.map((image) => image?.alt)].map(clean).filter(Boolean).join(", ");
}
