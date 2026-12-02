/**
 * Phone tile sizes use 480 units across the screen. Small is 99 × 99, medium is 210 × 210, and wide is 432 × 210.
 *
 * - `flip` turns a medium or wide tile to a back with its own title, text, and image.
 * - `cycle` slides a medium or wide tile through up to nine photos; with none it shows its title on the tile color.
 * - `iconic` shows a one-color icon and count on the theme color or a solid custom color. A wide tile adds up to
 *   three lines.
 *
 * A small tile shows its small image or icon and count. Its face stays still.
 */
import { isOneOf, isRecord } from "../shared/guards.js";
import { assertTileImage, tileContentError } from "./tile-content.js";
import type { TileImage } from "./tile-content.js";

/** A phone tile that turns over to a back face with its own text and image. */
export interface FlipTile {
  readonly style: "flip";
  readonly title?: string;
  /** 1–99 in the corner; 0 hides it; larger counts show 99. */
  readonly count?: number;
  readonly smallImage?: TileImage;
  readonly image?: TileImage;
  readonly wideImage?: TileImage;
  readonly back?: { readonly title?: string; readonly body?: string; readonly image?: TileImage };
  readonly wideBack?: { readonly body?: string; readonly image?: TileImage };
}

/** A phone tile that slides through photos. */
export interface CycleTile {
  readonly style: "cycle";
  readonly title?: string;
  readonly count?: number;
  readonly smallImage?: TileImage;
  /** Up to nine photos. */
  readonly images: readonly TileImage[];
}

/** A phone tile with a one-color icon, a count, and on the wide tile up to three lines. */
export interface IconicTile {
  readonly style: "iconic";
  readonly title?: string;
  readonly count?: number;
  /** Medium tile and wide tile without lines. Transparent background, drawn in one color. */
  readonly icon?: TileImage;
  /** Small tile and wide tile with lines. */
  readonly smallIcon?: TileImage;
  /** Up to three lines on the wide tile; the first is larger. */
  readonly lines?: readonly string[];
  /** Opaque `#rrggbb`; the accent shows otherwise. */
  readonly background?: string;
}

/** A phone tile in one of its three styles. */
export type PhoneTile = FlipTile | CycleTile | IconicTile;

/** A partial change: omitted fields keep their value, `null` clears the field. */
export type PhoneTileChange<T extends PhoneTile = PhoneTile> = T extends PhoneTile
  ? { readonly style: T["style"] } & { readonly [K in Exclude<keyof T, "style">]?: T[K] | null }
  : never;

/** The back face shown at this size, with wide text and images overriding the medium ones. */
export function phoneFlipBack(
  tile: FlipTile,
  size: "small" | "medium" | "wide",
): Readonly<{ title: string | undefined; body: string | undefined; image: TileImage | undefined }> | undefined {
  if (size === "small") return undefined;
  const wide = size === "wide" ? tile.wideBack : undefined;
  const title = tile.back?.title;
  const body = wide?.body ?? tile.back?.body;
  const image = wide?.image ?? tile.back?.image;
  return title?.trim() || body?.trim() || image ? { title, body, image } : undefined;
}

/** The icon shown at this size, preferring the small icon beside lines. */
export function phoneIconImage(tile: IconicTile, size: "small" | "medium" | "wide"): TileImage | undefined {
  const small = size === "small" || (size === "wide" && tile.lines?.some(Boolean));
  return small ? (tile.smallIcon ?? tile.icon) : (tile.icon ?? tile.smallIcon);
}

/** The count as shown: 0 hides it, above 99 shows 99. */
export function phoneTileCount(count?: number): number {
  if (count === undefined || !Number.isFinite(count) || count <= 0) return 0;
  return Math.min(99, Math.floor(count));
}

/** An opaque `#rrggbb` (or `#rgb`) background, normalized; anything else (including transparency) gives `undefined`. */
export function opaqueTileColor(color: string | undefined): string | undefined {
  if (!color) return undefined;
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/iu.exec(color);
  if (short)
    return `#${short
      .slice(1)
      .map((digit) => digit.repeat(2))
      .join("")}`.toLowerCase();
  return /^#[0-9a-f]{6}$/iu.test(color) ? color.toLowerCase() : undefined;
}

const styles: readonly PhoneTile["style"][] = ["flip", "cycle", "iconic"];

const fields: Readonly<Record<PhoneTile["style"], ReadonlySet<string>>> = {
  flip: new Set(["title", "count", "smallImage", "image", "wideImage", "back", "wideBack"]),
  cycle: new Set(["title", "count", "smallImage", "images"]),
  iconic: new Set(["title", "count", "icon", "smallIcon", "lines", "background"]),
};

const imageFields: ReadonlySet<string> = new Set(["smallImage", "image", "wideImage", "icon", "smallIcon"]);

function checkField(key: string, value: unknown): void {
  if (key === "title" && typeof value !== "string") throw tileContentError("Expected text", key);
  if (key === "count" && (typeof value !== "number" || !Number.isInteger(value) || value < 0)) {
    throw tileContentError("A count is a whole number ≥ 0", key);
  }
  if (imageFields.has(key)) assertTileImage(value, key);
  if (key === "back" || key === "wideBack") {
    if (!isRecord(value)) throw tileContentError("Expected a back face { title?, body?, image? }", key);
    if (value["image"] !== undefined) assertTileImage(value["image"], `${key}.image`);
    for (const text of ["title", "body"]) {
      if (value[text] !== undefined && typeof value[text] !== "string") {
        throw tileContentError("Expected text", `${key}.${text}`);
      }
    }
  }
  if (key === "images") {
    if (!Array.isArray(value) || value.length > 9) throw tileContentError("A cycle tile takes up to nine images", key);
    value.forEach((image, index) => {
      assertTileImage(image, `images[${index}]`);
    });
  }
  if (
    key === "lines" &&
    (!Array.isArray(value) || value.length > 3 || value.some((line) => typeof line !== "string"))
  ) {
    throw tileContentError("Up to three lines of text", key);
  }
  if (
    key === "background" &&
    (typeof value !== "string" || !/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/iu.test(value))
  ) {
    throw tileContentError("A background is a hex color", key);
  }
}

/** Throws a `TileContentError` unless `value` is a phone tile or a change to one. */
function assertPhoneTileChange(value: unknown): asserts value is PhoneTileChange {
  if (!isRecord(value)) throw tileContentError("Expected a phone tile", "tile");
  const { style } = value;
  if (!isOneOf(styles, style)) throw tileContentError('"style" must be flip, cycle or iconic', "style");
  for (const [key, field] of Object.entries(value)) {
    if (key === "style") continue;
    if (!fields[style].has(key)) throw tileContentError(`Unknown field "${key}" for a ${style} tile`, key);
    if (field !== null && field !== undefined) checkField(key, field);
  }
}

/** Throws a `TileContentError` unless `value` is a whole phone tile. */
function assertPhoneTile(value: unknown): asserts value is PhoneTile {
  assertPhoneTileChange(value);
  if (Object.values(value).includes(null)) throw tileContentError("A phone tile has no cleared fields", "tile");
  if (value.style === "cycle" && !Array.isArray(value.images)) throw tileContentError("Expected a list", "images");
}

/**
 * Validates a phone tile, or a change to one (which may hold `null` to clear fields), from any source. Returns it
 * typed, or throws a `TileContentError` that names the field.
 */
export function validatePhoneTile(value: unknown): PhoneTileChange {
  assertPhoneTileChange(value);
  return value;
}

/** Applies a change to a phone tile: omitted fields keep their value and `null` clears one. Its style cannot change. */
export function updatePhoneTile(current: PhoneTile | undefined, change: PhoneTileChange): PhoneTile {
  assertPhoneTileChange(change);
  if (current && current.style !== change.style)
    throw new TypeError(`A ${current.style} tile cannot become a ${change.style} tile`);
  const next: Record<string, unknown> = { ...current, style: change.style };
  for (const [key, value] of Object.entries(change)) {
    if (value === null) delete next[key];
    else if (value !== undefined) next[key] = value;
  }
  if (next["style"] === "cycle") next["images"] ??= [];
  assertPhoneTile(next);
  return next;
}

/** Visible text of a phone tile at a size, for its accessible name. */
export function phoneTileSummary(
  tile: PhoneTile,
  size: "small" | "medium" | "wide",
  visible?: { side: "front" | "back"; cycleIndex: number },
): string {
  const parts: (string | undefined)[] = [];
  if (size !== "small" && (tile.style !== "flip" || visible?.side !== "back")) parts.push(tile.title);
  if (tile.style === "flip") {
    const back = phoneFlipBack(tile, size);
    if (back && visible?.side !== "front") {
      parts.push(back.body);
      if (visible || back.title !== tile.title) parts.push(back.title);
    }
    if (visible) {
      const image =
        size === "small"
          ? tile.smallImage
          : visible.side === "back"
            ? back?.image
            : ((size === "wide" ? tile.wideImage : undefined) ?? tile.image);
      parts.push(image?.alt);
    }
  }
  if (tile.style === "cycle" && visible) {
    const image =
      size === "small" || tile.images.length === 0
        ? tile.smallImage
        : tile.images[visible.cycleIndex % tile.images.length];
    parts.push(image?.alt);
  }
  if (tile.style === "iconic") {
    if (size === "wide") parts.push(...(tile.lines ?? []));
    if (visible) parts.push(phoneIconImage(tile, size)?.alt);
  }
  return parts
    .map((part) => part?.replaceAll(/\s+/gu, " ").trim())
    .filter(Boolean)
    .join(", ");
}
