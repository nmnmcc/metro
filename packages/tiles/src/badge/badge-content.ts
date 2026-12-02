import { isOneOf, isRecord } from "../shared/guards.js";

/** Status icons a tile badge can show (desktop). The phone shows only `alert` and `attention`. */
export type BadgeGlyph =
  | "activity"
  | "alarm"
  | "alert"
  | "attention"
  | "available"
  | "away"
  | "busy"
  | "error"
  | "new-message"
  | "paused"
  | "playing"
  | "unavailable";

/** Every status icon, in alphabetical order. */
export const badgeGlyphs: readonly BadgeGlyph[] = [
  "activity",
  "alarm",
  "alert",
  "attention",
  "available",
  "away",
  "busy",
  "error",
  "new-message",
  "paused",
  "playing",
  "unavailable",
];

/** Icons the phone shows; it clears the badge for the others. */
export const phoneBadgeGlyphs: readonly BadgeGlyph[] = ["alert", "attention"];

/** A tile badge: a count or a status icon. */
export type BadgeContent =
  | { readonly kind: "number"; readonly value: number }
  | { readonly kind: "glyph"; readonly glyph: BadgeGlyph };

/** Validates badge content from any source; returns `null` for "no badge" (a count of 0, `null` or `undefined`). */
export function normalizeBadge(value: unknown): BadgeContent | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) throw new TypeError('A badge is { kind: "number", value } or { kind: "glyph", glyph }');
  const { kind } = value;
  if (kind === "number") {
    const count = value["value"];
    if (typeof count !== "number" || !Number.isInteger(count) || count < 0)
      throw new RangeError(`A badge count is a whole number ≥ 0, not ${String(count)}`);
    return count === 0 ? null : { kind: "number", value: count };
  }
  if (kind === "glyph") {
    const { glyph } = value;
    if (!isOneOf(badgeGlyphs, glyph)) throw new RangeError(`Unknown badge glyph "${String(glyph)}"`);
    return { kind: "glyph", glyph };
  }
  throw new TypeError(`Unknown badge kind "${String(kind)}"`);
}

/** Short form for a badge that shows a count. */
export function countBadge(value: number): BadgeContent {
  return { kind: "number", value };
}

/** Short form for a badge that shows a status icon. */
export function glyphBadge(glyph: BadgeGlyph): BadgeContent {
  return { kind: "glyph", glyph };
}

/** What a badge draws: the count text (already localized) or a status icon. */
export type BadgeDisplay =
  | { readonly kind: "number"; readonly text: string; readonly count: number }
  | { readonly kind: "glyph"; readonly glyph: BadgeGlyph };

function badgeNumberFormat(locale?: string): Intl.NumberFormat {
  const options = { useGrouping: false };
  try {
    return new Intl.NumberFormat(locale === "" ? undefined : locale, options);
  } catch (error) {
    // HTML's lang also accepts grandfathered tags such as i-klingon, which Intl rejects.
    if (!(error instanceof RangeError)) throw error;
    return new Intl.NumberFormat(undefined, options);
  }
}

/**
 * What a badge shows: counts 1–99 as-is, larger counts as "99+" (digits translated with Intl.NumberFormat); `null`
 * for no badge, or for an icon the phone does not show.
 */
export function badgeDisplay(
  value: BadgeContent | null | undefined,
  formFactor: "desktop" | "phone" = "desktop",
  locale?: string,
): BadgeDisplay | null {
  const badge = normalizeBadge(value);
  if (!badge) return null;
  if (badge.kind === "number") {
    const format = badgeNumberFormat(locale);
    return {
      kind: "number",
      text: badge.value > 99 ? `${format.format(99)}+` : format.format(badge.value),
      count: badge.value,
    };
  }
  if (formFactor === "phone" && !phoneBadgeGlyphs.includes(badge.glyph)) return null;
  return badge;
}

/** Default English descriptions of icons for accessible names. */
export const badgeGlyphLabels: Readonly<Record<BadgeGlyph, string>> = {
  activity: "Activity",
  alarm: "Alarm",
  alert: "Alert",
  attention: "Attention",
  available: "Available",
  away: "Away",
  busy: "Busy",
  error: "Error",
  "new-message": "New message",
  paused: "Paused",
  playing: "Playing",
  unavailable: "Unavailable",
};
