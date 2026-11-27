/**
 * The live tile content model: what a tile shows at each size, as typed Metro tile layouts.
 *
 * Sizes (desktop 1 unit = 1 CSS px at 100 %, phone 1 unit = 1.4 phone px):
 * - `small` 70 × 70 desktop (logo and badge only) / 99 × 99 phone
 * - `medium` 150 × 150 desktop / 210 × 210 phone
 * - `wide` 310 × 150 desktop / 432 × 210 phone
 * - `large` 310 × 310, desktop only
 */

/** Tile sizes as the user picks them on Start. */
export type TileSize = "small" | "medium" | "wide" | "large";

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

/** A content error. `path` locates the field, e.g. `wide.lines[5]`. */
export interface TileContentError extends Error {
  readonly name: "TileContentError";
  readonly path: string;
}

/** Creates a {@link TileContentError}. */
export function tileContentError(message: string, path: string): TileContentError {
  return Object.assign(new Error(`${path}: ${message}`), { name: "TileContentError" as const, path });
}

/** `true` for errors from content validation. */
export function isTileContentError(error: unknown): error is TileContentError {
  return (
    error instanceof Error &&
    error.name === "TileContentError" &&
    typeof (error as { path?: unknown }).path === "string"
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
const desktopOnly = new Set<string>(["columns"]);
/** Layouts that exist only on the phone. */
const phoneOnly = new Set<string>(["icon", "icon-text"]);
/** Layouts whose text band sits beside the logo: `name` branding reverts to `logo` (desktop) or `none` (phone). */
const logoOnly = new Set<string>(["banner", "peek-banner", "image-collection"]);

function assertString(value: unknown, path: string, { optional = false } = {}): void {
  if (value === undefined && optional) return;
  if (typeof value !== "string") throw tileContentError("Expected text", path);
}

function assertImage(value: unknown, path: string): void {
  if (typeof value !== "object" || value === null) throw tileContentError("Expected an image { src, alt? }", path);
  const image = value as Record<string, unknown>;
  if (typeof image["src"] !== "string" || image["src"].trim() === "")
    throw tileContentError("An image needs a src", `${path}.src`);
  assertString(image["alt"], `${path}.alt`, { optional: true });
}

function assertList(value: unknown, path: string, max: number, min = 0): readonly unknown[] {
  if (!Array.isArray(value)) throw tileContentError("Expected a list", path);
  if (value.length > max)
    throw tileContentError(`At most ${max} ${max === 1 ? "entry" : "entries"} fit, not ${value.length}`, path);
  if (value.length < min)
    throw tileContentError(`At least ${min} ${min === 1 ? "entry is" : "entries are"} needed`, path);
  return value;
}

function assertText(
  value: unknown,
  path: string,
  limits: Readonly<Record<TileText["kind"], number>>,
  allowed?: readonly TileText["kind"][],
): void {
  if (typeof value !== "object" || value === null) throw tileContentError("Expected a text group", path);
  const text = value as Record<string, unknown>;
  const kind = text["kind"] as TileText["kind"];
  if (!(kind in limits) || !limits[kind] || (allowed && !allowed.includes(kind))) {
    const kinds = (allowed ?? (Object.keys(limits) as TileText["kind"][])).filter((entry) => limits[entry]);
    throw tileContentError(`"${String(kind)}" does not fit here; use ${kinds.join(", ")}`, `${path}.kind`);
  }
  if (kind === "heading-lines" || kind === "heading-body") assertString(text["heading"], `${path}.heading`);
  if (kind === "heading-lines" || kind === "lines") {
    assertList(text["lines"], `${path}.lines`, limits[kind]).forEach((line, index) =>
      assertString(line, `${path}.lines[${index}]`),
    );
  }
  if (kind === "heading-body" || kind === "body" || kind === "large-body") assertString(text["body"], `${path}.body`);
}

function assertFlat(
  layout: Record<string, unknown>,
  path: string,
  limits: Readonly<Record<TileText["kind"], number>>,
): void {
  assertText({ ...layout, kind: layout["layout"] }, path, limits);
}

function assertColumns(
  layout: Record<string, unknown>,
  path: string,
  rowsWithHeading: number,
  rowsWithout: number,
): void {
  assertString(layout["heading"], `${path}.heading`, { optional: true });
  const max = layout["heading"] === undefined ? rowsWithout : rowsWithHeading;
  assertList(layout["rows"], `${path}.rows`, max, 1).forEach((row, index) => {
    if (!Array.isArray(row) || row.length !== 2)
      throw tileContentError("A row is a [label, value] pair", `${path}.rows[${index}]`);
    assertString(row[0], `${path}.rows[${index}][0]`);
    assertString(row[1], `${path}.rows[${index}][1]`);
  });
  if (!["even", "wide-label", "narrow-label"].includes(layout["split"] as string)) {
    throw tileContentError('"split" must be even, wide-label or narrow-label', `${path}.split`);
  }
}

const caption = ["body", "lines"] as const;
const captionLimits = { "heading-lines": 0, "heading-body": 0, lines: 2, body: 2, "large-body": 0 };

function assertLayout(size: TileSize, value: unknown, path: string): void {
  if (typeof value !== "object" || value === null) throw tileContentError("Expected a layout", path);
  const layout = value as Record<string, unknown>;
  const name = layout["layout"];
  const unknown = (): never => {
    throw tileContentError(`"${String(name)}" is not a ${size} tile layout`, `${path}.layout`);
  };
  switch (size) {
    case "small":
      if (name === "image") return assertImage(layout["image"], `${path}.image`);
      if (name === "icon") return assertImage(layout["icon"], `${path}.icon`);
      return unknown();
    case "medium":
      switch (name) {
        case "heading-lines":
        case "heading-body":
        case "lines":
        case "body":
          return assertFlat(layout, path, textLimits.medium);
        case "block":
          assertString(layout["block"], `${path}.block`);
          return assertString(layout["label"], `${path}.label`);
        case "image":
          return assertImage(layout["image"], `${path}.image`);
        case "peek-image":
          assertImage(layout["image"], `${path}.image`);
          return assertText(layout["back"], `${path}.back`, textLimits.medium);
        case "icon":
          return assertImage(layout["icon"], `${path}.icon`);
        default:
          return unknown();
      }
    case "wide":
      switch (name) {
        case "heading-lines":
        case "heading-body":
        case "lines":
        case "body":
        case "large-body":
          return assertFlat(layout, path, textLimits.wide);
        case "columns":
          return assertColumns(layout, path, 4, 5);
        case "block-lines":
          assertList(layout["lines"], `${path}.lines`, 4).forEach((line, index) =>
            assertString(line, `${path}.lines[${index}]`),
          );
          assertString(layout["block"], `${path}.block`);
          return assertString(layout["label"], `${path}.label`);
        case "block-body":
          assertString(layout["body"], `${path}.body`);
          assertString(layout["block"], `${path}.block`);
          return assertString(layout["label"], `${path}.label`);
        case "image":
          return assertImage(layout["image"], `${path}.image`);
        case "image-collection":
          assertList(layout["images"], `${path}.images`, 5, 1).forEach((image, index) =>
            assertImage(image, `${path}.images[${index}]`),
          );
          return;
        case "banner":
          assertImage(layout["image"], `${path}.image`);
          return assertText(layout["caption"], `${path}.caption`, captionLimits, caption);
        case "thumbnail":
          assertImage(layout["image"], `${path}.image`);
          return assertText(layout["text"], `${path}.text`, textLimits.wide);
        case "thumbnail-portrait":
          assertImage(layout["image"], `${path}.image`);
          assertString(layout["heading"], `${path}.heading`);
          return assertString(layout["body"], `${path}.body`);
        case "peek-image":
        case "peek-collection":
          if (name === "peek-image") assertImage(layout["image"], `${path}.image`);
          else
            assertList(layout["images"], `${path}.images`, 5, 1).forEach((image, index) =>
              assertImage(image, `${path}.images[${index}]`),
            );
          if (layout["thumbnail"] !== undefined) {
            assertImage(layout["thumbnail"], `${path}.thumbnail`);
            return assertText(layout["back"], `${path}.back`, textLimits.wide, ["heading-body", "large-body"]);
          }
          return assertText(layout["back"], `${path}.back`, textLimits["peek-wide"]);
        case "peek-banner":
          assertImage(layout["image"], `${path}.image`);
          return assertText(layout["back"], `${path}.back`, { ...captionLimits, lines: 5, body: 5 }, caption);
        case "icon-text":
          assertImage(layout["icon"], `${path}.icon`);
          assertString(layout["heading"], `${path}.heading`, { optional: true });
          if (layout["lines"] !== undefined) {
            assertList(layout["lines"], `${path}.lines`, 2).forEach((line, index) =>
              assertString(line, `${path}.lines[${index}]`),
            );
          }
          return;
        default:
          return unknown();
      }
    case "large":
      switch (name) {
        case "heading-lines":
        case "lines":
          return assertFlat(layout, path, textLimits.large);
        case "columns":
          return assertColumns(layout, path, 9, 11);
        case "headline":
          assertString(layout["heading"], `${path}.heading`);
          assertList(layout["subheadings"], `${path}.subheadings`, 2).forEach((line, index) =>
            assertString(line, `${path}.subheadings[${index}]`),
          );
          assertList(layout["lines"], `${path}.lines`, 2).forEach((line, index) =>
            assertString(line, `${path}.lines[${index}]`),
          );
          return;
        case "list":
          assertList(layout["items"], `${path}.items`, 3, 1).forEach((item, index) =>
            assertText(item, `${path}.items[${index}]`, textLimits.list),
          );
          return;
        case "block-summary":
          assertString(layout["heading"], `${path}.heading`);
          assertList(layout["lines"], `${path}.lines`, 2).forEach((line, index) =>
            assertString(line, `${path}.lines[${index}]`),
          );
          assertList(layout["details"], `${path}.details`, 4).forEach((line, index) =>
            assertString(line, `${path}.details[${index}]`),
          );
          assertString(layout["block"], `${path}.block`);
          return assertString(layout["label"], `${path}.label`);
        case "block-image":
          assertImage(layout["image"], `${path}.image`);
          assertString(layout["block"], `${path}.block`);
          assertList(layout["headings"], `${path}.headings`, 2).forEach((line, index) =>
            assertString(line, `${path}.headings[${index}]`),
          );
          assertList(layout["details"], `${path}.details`, 4).forEach((line, index) =>
            assertString(line, `${path}.details[${index}]`),
          );
          return;
        case "image":
          return assertImage(layout["image"], `${path}.image`);
        case "image-collection":
          assertList(layout["images"], `${path}.images`, 5, 1).forEach((image, index) =>
            assertImage(image, `${path}.images[${index}]`),
          );
          if (layout["caption"] !== undefined) assertText(layout["caption"], `${path}.caption`, captionLimits, caption);
          return;
        case "banner":
          assertImage(layout["image"], `${path}.image`);
          return assertText(layout["caption"], `${path}.caption`, captionLimits, caption);
        case "overlay":
          assertImage(layout["image"], `${path}.image`);
          assertString(layout["heading"], `${path}.heading`, { optional: true });
          if (layout["text"] !== undefined)
            assertText(layout["text"], `${path}.text`, { ...captionLimits, lines: 3, body: 3 }, caption);
          if (layout["heading"] === undefined && layout["text"] === undefined)
            throw tileContentError("An overlay needs a heading or text", path);
          return;
        case "thumbnail-list": {
          assertString(layout["heading"], `${path}.heading`, { optional: true });
          if (layout["placement"] !== undefined && layout["placement"] !== "start" && layout["placement"] !== "end") {
            throw tileContentError('"placement" must be start or end', `${path}.placement`);
          }
          assertList(layout["items"], `${path}.items`, 3, 1).forEach((item, index) => {
            const entry = item as Record<string, unknown> | null;
            assertImage(entry?.["image"], `${path}.items[${index}].image`);
            assertText(entry?.["text"], `${path}.items[${index}].text`, textLimits["thumbnail-list"]);
          });
          return;
        }
        case "thumbnail-summary":
          assertImage(layout["image"], `${path}.image`);
          assertString(layout["heading"], `${path}.heading`);
          assertString(layout["body"], `${path}.body`);
          return assertString(layout["line"], `${path}.line`, { optional: true });
        default:
          return unknown();
      }
  }
}

const sizes: readonly TileSize[] = ["small", "medium", "wide", "large"];
const brandings: readonly TileBranding[] = ["none", "logo", "name"];

/**
 * Validates tile content from any source (code, storage, a feed): known layouts per size, required fields, images
 * with a `src`, and no more lines, rows, items or images than the layout shows. Returns the content typed, or
 * throws a {@link TileContentError} that names the field.
 */
export function validateTileContent(value: unknown): TileContent {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw tileContentError("Expected tile content", "content");
  const content = value as Record<string, unknown>;
  for (const key of Object.keys(content)) {
    if (!(sizes as readonly string[]).includes(key) && key !== "branding" && key !== "lang") {
      throw tileContentError(`Unknown field "${key}"`, "content");
    }
  }
  if (!sizes.some((size) => content[size] !== undefined))
    throw tileContentError("Give content for at least one size", "content");
  for (const size of sizes) if (content[size] !== undefined) assertLayout(size, content[size], size);
  if (content["branding"] !== undefined && !brandings.includes(content["branding"] as TileBranding)) {
    throw tileContentError('"branding" must be none, logo or name', "branding");
  }
  assertString(content["lang"], "lang", { optional: true });
  return value as TileContent;
}

/**
 * The layout a tile of `size` shows on a form factor, or `undefined` (the tile keeps its previous or default
 * face): the desktop small tile shows no content and the desktop has no phone icon layouts; the phone has no
 * large tile and no column layouts.
 */
export function layoutForSize(content: TileContent, size: TileSize, formFactor: FormFactor): TileLayout | undefined {
  const layout = content[size];
  if (!layout) return undefined;
  if (formFactor === "desktop") {
    if (size === "small" || phoneOnly.has(layout.layout)) return undefined;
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
  const captioned = logoOnly.has(layout.layout) && (layout.layout !== "image-collection" || "caption" in layout);
  if (formFactor === "phone") return requested === "none" || captioned ? "none" : "name";
  return requested === "name" && captioned ? "logo" : requested;
}

/** `true` for layouts that alternate between a front and a back face. */
export function isPeekLayout(layout: TileLayout): boolean {
  return layout.layout.startsWith("peek-");
}

const clean = (value: string | undefined): string => value?.replace(/\s+/g, " ").trim() ?? "";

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
      parts.push(...textSummary({ ...layout, kind: layout.layout } as TileText));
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
      parts.push(`${clean(layout.block)}`, ...layout.headings, ...layout.details);
      images.push(layout.image);
      break;
    case "image":
      images.push(layout.image);
      break;
    case "image-collection":
      if ("caption" in layout && layout.caption) parts.push(...textSummary(layout.caption));
      images.push(...layout.images);
      break;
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
