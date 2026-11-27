import { tileContentError } from "./tile-content.js";
import type { TileImage } from "./tile-content.js";

/**
 * Phone tile styles. Sizes in phone px (480 per screen width): small 99 × 99, medium 210 × 210, wide 432 × 210.
 *
 * - `flip`: the medium and wide tile flip over to a back face with its own title, body and image.
 * - `cycle`: the medium and wide tile slide through one to nine photos.
 * - `iconic`: a monochrome icon with the count beside it on the theme color (or an opaque custom color);
 *   the wide tile adds up to three lines of content.
 *
 * Small tiles show only their small image or icon (and count); they never flip or cycle.
 */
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

export interface CycleTile {
  readonly style: "cycle";
  readonly title?: string;
  readonly count?: number;
  readonly smallImage?: TileImage;
  /** One to nine photos. */
  readonly images: readonly TileImage[];
}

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

export type PhoneTile = FlipTile | CycleTile | IconicTile;

/** A partial change: omitted fields keep their value, `null` clears the field. */
export type PhoneTileChange<T extends PhoneTile = PhoneTile> = T extends PhoneTile
  ? { readonly style: T["style"] } & { readonly [K in Exclude<keyof T, "style">]?: T[K] | null }
  : never;

/** The count as shown: 0 hides it, above 99 shows 99. */
export function phoneTileCount(count: number | undefined): number {
  if (count === undefined || !Number.isFinite(count) || count <= 0) return 0;
  return Math.min(99, Math.floor(count));
}

/** An opaque `#rrggbb` (or `#rgb`) background, normalized; anything else (including transparency) gives `undefined`. */
export function opaqueTileColor(color: string | undefined): string | undefined {
  if (!color) return undefined;
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color);
  if (short)
    return `#${short
      .slice(1)
      .map((digit) => `${digit}${digit}`)
      .join("")}`.toLowerCase();
  return /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : undefined;
}

const fields: Readonly<Record<PhoneTile["style"], readonly string[]>> = {
  flip: ["title", "count", "smallImage", "image", "wideImage", "back", "wideBack"],
  cycle: ["title", "count", "smallImage", "images"],
  iconic: ["title", "count", "icon", "smallIcon", "lines", "background"],
};

function checkImage(value: unknown, path: string): void {
  if (
    typeof value !== "object" ||
    value === null ||
    typeof (value as TileImage).src !== "string" ||
    !(value as TileImage).src
  ) {
    throw tileContentError("Expected an image { src, alt? }", path);
  }
}

/** Validates a phone tile (or a change, which may hold `null` to clear fields). */
export function validatePhoneTile<T extends PhoneTile | PhoneTileChange>(value: T): T {
  const tile = value as unknown as Record<string, unknown>;
  const style = tile["style"] as PhoneTile["style"];
  if (!(style in fields)) throw tileContentError('"style" must be flip, cycle or iconic', "style");
  for (const [key, field] of Object.entries(tile)) {
    if (key === "style" || field === null || field === undefined) continue;
    if (!fields[style].includes(key)) throw tileContentError(`Unknown field "${key}" for a ${style} tile`, key);
    if (key === "title" && typeof field !== "string") throw tileContentError("Expected text", key);
    if (key === "count" && (typeof field !== "number" || !Number.isInteger(field) || field < 0)) {
      throw tileContentError("A count is a whole number ≥ 0", key);
    }
    if (["smallImage", "image", "wideImage", "icon", "smallIcon"].includes(key)) checkImage(field, key);
    if (key === "back" || key === "wideBack") {
      const face = field as Record<string, unknown>;
      if (face["image"] !== undefined) checkImage(face["image"], `${key}.image`);
      for (const text of ["title", "body"]) {
        if (face[text] !== undefined && typeof face[text] !== "string")
          throw tileContentError("Expected text", `${key}.${text}`);
      }
    }
    if (key === "images") {
      if (!Array.isArray(field) || field.length < 1 || field.length > 9)
        throw tileContentError("A cycle tile takes one to nine images", key);
      field.forEach((image, index) => checkImage(image, `images[${index}]`));
    }
    if (key === "lines") {
      if (!Array.isArray(field) || field.length > 3 || field.some((line) => typeof line !== "string")) {
        throw tileContentError("Up to three lines of text", key);
      }
    }
    if (
      key === "background" &&
      (typeof field !== "string" || !/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(field))
    ) {
      throw tileContentError("A background is a hex color", key);
    }
  }
  return value;
}

/** Applies a change to a phone tile. Its style cannot change. */
export function updatePhoneTile(current: PhoneTile | undefined, change: PhoneTileChange): PhoneTile {
  validatePhoneTile(change);
  if (current && current.style !== change.style)
    throw new TypeError(`A ${current.style} tile cannot become a ${change.style} tile`);
  const next: Record<string, unknown> = { ...(current ?? {}), style: change.style };
  for (const [key, value] of Object.entries(change)) {
    if (value === null) delete next[key];
    else if (value !== undefined) next[key] = value;
  }
  if (next["style"] === "cycle" && !Array.isArray(next["images"])) next["images"] = [];
  return next as unknown as PhoneTile;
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
    if (size !== "small" && visible?.side !== "front") {
      parts.push(size === "wide" ? (tile.wideBack?.body ?? tile.back?.body) : tile.back?.body);
      if (visible || tile.back?.title !== tile.title) parts.push(tile.back?.title);
    }
    if (visible) {
      const image =
        size === "small"
          ? tile.smallImage
          : visible.side === "back"
            ? ((size === "wide" ? tile.wideBack?.image : undefined) ?? tile.back?.image)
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
  if (tile.style === "iconic" && size === "wide") parts.push(...(tile.lines ?? []));
  return parts
    .map((part) => part?.replaceAll(/\s+/gu, " ").trim())
    .filter(Boolean)
    .join(", ");
}
