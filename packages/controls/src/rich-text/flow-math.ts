/**
 * Pure arithmetic behind linked overflow: a RichTextBlock whose content continues in RichTextBlockOverflow boxes.
 *
 * The content of a RichTextBlock is flattened into one linear string: text nodes contribute their characters and
 * atomic inlines (images, `RichTextInlineUI`, line breaks) contribute one object replacement character (U+FFFC).
 * Offsets into that string are what the layout engine splits at. Everything here is DOM-free so it can be unit
 * tested in Node; the DOM side lives in `text-map.ts` and `flow.ts`.
 */

/** Stand-in for an atomic inline (image, inline UI, line break) in the linear text. */
export const OBJECT_REPLACEMENT = "￼";

/** A rectangle in viewport coordinates (the subset of `DOMRect` the line logic needs). */
export interface LineRect {
  readonly top: number;
  readonly bottom: number;
}

const segmenters: { grapheme?: Intl.Segmenter; word?: Intl.Segmenter } = {};

/**
 * Every grapheme cluster boundary of `text`, including `0` and `text.length`, ascending. Splitting only at these
 * offsets keeps surrogate pairs, combining marks and emoji sequences intact across columns.
 */
export function graphemeBoundaries(text: string): Int32Array {
  const graphemes = (segmenters.grapheme ??= new Intl.Segmenter(undefined, { granularity: "grapheme" }));
  const result = new Int32Array(text.length + 1);
  let count = 0;
  for (const { index } of graphemes.segment(text)) result[count++] = index;
  result[count++] = text.length;
  return result.slice(0, count);
}

/**
 * Offsets that end a word (word-ellipsis trimming cuts at these): the end of every word-like segment,
 * ascending. Falls back to grapheme boundaries for text without word segments (for example a run of symbols).
 */
export function wordEndBoundaries(text: string): Int32Array {
  const words = (segmenters.word ??= new Intl.Segmenter(undefined, { granularity: "word" }));
  const ends: number[] = [0];
  for (const { index, segment, isWordLike } of words.segment(text)) {
    if (isWordLike || (segment.trim() !== "" && segment !== OBJECT_REPLACEMENT)) ends.push(index + segment.length);
    else if (segment === OBJECT_REPLACEMENT) ends.push(index + 1);
  }
  return Int32Array.from(new Set(ends)).toSorted();
}

/** Index of the first boundary `>= offset` (binary search over an ascending array). */
export function boundaryIndex(boundaries: ArrayLike<number>, offset: number): number {
  let lo = 0;
  let hi = boundaries.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if ((boundaries[mid] ?? Number.POSITIVE_INFINITY) < offset) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Find the largest index `i` in `[lo, hi]` for which `fits(i)` is true. Start at `lo`, which fits. Use `hint` for
 * the first step and double the step until it stops fitting, then search by halves. The last column’s length is a
 * good hint. A column takes O(log(column length)) layout checks instead of O(log(document length)).
 */
export function searchFit(lo: number, hi: number, fits: (index: number) => boolean, hint = 64): number {
  let good = lo;
  let bad = hi + 1;
  let step = Math.max(1, Math.floor(hint));
  while (good + step < bad) {
    const probe = good + step;
    if (fits(probe)) {
      good = probe;
      step *= 2;
    } else {
      bad = probe;
      break;
    }
  }
  while (bad - good > 1) {
    const mid = (good + bad) >>> 1;
    if (fits(mid)) good = mid;
    else bad = mid;
  }
  return good;
}

/**
 * `true` when two icon boxes sit on the same line. Icon boxes are content areas, not line boxes, so with tight
 * leading (56/68 headers) boxes of adjacent lines overlap; comparing each box's vertical centre with the other
 * box's extent stays correct there and with mixed font sizes on one line.
 */
export function sameLine(a: LineRect, b: LineRect): boolean {
  const ca = (a.top + a.bottom) / 2;
  const cb = (b.top + b.bottom) / 2;
  return (ca >= b.top && ca <= b.bottom) || (cb >= a.top && cb <= a.bottom);
}

/**
 * Start of the line that holds the grapheme at `offset`, scanning back over `positions` (grapheme boundaries in
 * `[start, offset]`, ascending). `rectAt(p)` returns the box of the grapheme starting at `p`, or `null` for
 * collapsed white space and zero-size boxes (which belong to either line). The result never comes before `start`.
 *
 * The browser has already broken the lines; this reads where it broke them, so the column ends exactly where the
 * full layout would wrap (Unicode line breaks, hyphens, CJK, and `overflow-wrap`), without re-implementing line
 * breaking.
 */
export function lineStart(
  positions: ArrayLike<number>,
  offset: number,
  rectAt: (position: number) => LineRect | null,
): number {
  let index = boundaryIndex(positions, offset);
  if (index >= positions.length) index = positions.length - 1;
  let reference: LineRect | null = null;
  // The reference is the first visible grapheme at or after `offset` on the same line as `offset`'s grapheme.
  for (let i = index; i < positions.length && !reference; i++) reference = rectAt(positions[i] ?? 0);
  let result = positions[index] ?? offset;
  if (!reference) return result;
  for (let i = index - 1; i >= 0; i--) {
    const position = positions[i] ?? 0;
    const rect = rectAt(position);
    if (!rect) continue;
    if (!sameLine(rect, reference)) break;
    result = position;
  }
  return result;
}

/** Groups icon boxes (in reading order) into lines and returns the line count (for `maxLines`). */
export function countLines(rects: Iterable<LineRect>): number {
  let lines = 0;
  let current: { top: number; bottom: number } | null = null;
  for (const rect of rects) {
    if (rect.bottom - rect.top <= 0) continue;
    if (current && sameLine(rect, current)) {
      current.top = Math.min(current.top, rect.top);
      current.bottom = Math.max(current.bottom, rect.bottom);
      continue;
    }
    lines++;
    current = { top: rect.top, bottom: rect.bottom };
  }
  return lines;
}

/**
 * End of the look-ahead needed to decide where the line holding `offset` breaks: the browser only needs the rest
 * of the word that starts there, so lay out up to the next white space (capped at `limit` characters).
 */
export function lookahead(text: string, offset: number, limit = 256): number {
  const end = Math.min(text.length, offset + limit);
  for (let i = offset; i < end; i++) {
    if (/\s/u.test(text.charAt(i))) return Math.min(text.length, i + 1);
  }
  return end;
}

/** Moves `offset` back over trailing white space, never before `start` (an ellipsis follows the last icon). */
export function trimTrailingSpace(text: string, start: number, offset: number): number {
  let end = offset;
  while (end > start && /\s/u.test(text.charAt(end - 1))) end--;
  return end;
}
