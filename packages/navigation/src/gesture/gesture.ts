import { createVelocityTracker as trackVelocity } from "@ui-sdk/core/gesture";

/**
 * Pure gesture math shared by Panorama, Pivot and FlipView: axis locking, velocity tracking, inertia, snapping,
 * wrapping and parallax. Positions are in CSS px along the control's forward axis (the reading direction for
 * horizontal controls), so callers mirror for right-to-left before and after.
 */

/** About 2.7 mm at 96 dpi: the distance that tells a tap from a pan (METRO.md §7.2). */
export const panSlop = 10;

/** Release speed (px/ms) above which a pan counts as a flick and moves one item in its direction. */
export const flickVelocity = 0.3;

/** Deceleration (px/ms²) of free inertia after a flick. */
export const inertiaDeceleration = 0.0015;

/** The axis a pointer committed to, or `null` while it is still inside the pan slop. */
export function lockAxis(dx: number, dy: number, slop: number = panSlop): "x" | "y" | null {
  if (Math.hypot(dx, dy) < slop) return null;
  return Math.abs(dx) > Math.abs(dy) ? "x" : "y";
}

/** Velocity of a pointer along one axis, measured over its most recent samples. */
export interface VelocityTracker {
  add: (t: number, x: number) => void;
  /** px/ms; 0 when there is too little data or the pointer rested longer than the window before `now`. */
  velocity: (now?: number) => number;
  reset: () => void;
}

/** Tracks pointer samples; only those within the last `window` ms count toward the release velocity. */
export function createVelocityTracker(window = 100): VelocityTracker {
  const tracker = trackVelocity({ horizon: window, staleAfter: window, maxSpeed: Infinity });
  let latest = 0;
  return {
    add(time, position) {
      latest = time;
      tracker.add(time, position);
    },
    velocity: (now = latest) => tracker.velocity(now),
    reset: tracker.reset,
  };
}

/** Distance (px, signed) that free inertia carries content released at `velocity` px/ms. */
export function inertiaDistance(velocity: number, deceleration: number = inertiaDeceleration): number {
  return (Math.sign(velocity) * velocity * velocity) / (2 * deceleration);
}

/** Index modulo `count` (always 0…count−1). */
export function wrapIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return ((index % count) + count) % count;
}

/** Position modulo `total` (always 0 ≤ p < total). */
export function wrapPosition(position: number, total: number): number {
  if (total <= 0) return 0;
  return ((position % total) + total) % total;
}

/** Which page a paged control (Pivot, FlipView) settles on after a pan of `offset` px. */
export interface PageSettleInput {
  /** Page shown when the pan started. */
  readonly index: number;
  readonly count: number;
  /** Pan distance in px; positive moves forward (toward the next page). */
  readonly offset: number;
  /** Release velocity in px/ms; positive moves forward. */
  readonly velocity: number;
  /** Page size along the axis, in px. */
  readonly size: number;
  /** Pivot loops from the last page to the first; FlipView stops at the ends. */
  readonly loop: boolean;
}

/**
 * A flick moves one page in its direction; a slow pan moves one page once it passes half the page. A paged
 * control never moves more than one page per gesture (Metro Pivot and FlipView).
 */
export function settlePage({ index, count, offset, velocity, size, loop }: PageSettleInput): number {
  if (count <= 1) return 0;
  let step = 0;
  if (Math.abs(velocity) >= flickVelocity && Math.sign(velocity) === Math.sign(offset || velocity)) {
    step = Math.sign(velocity);
  } else if (Math.abs(offset) > size / 2) {
    step = Math.sign(offset);
  }
  const target = index + step;
  if (loop) return wrapIndex(target, count);
  return Math.min(count - 1, Math.max(0, target));
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Panorama                                                                                                      */
/* ------------------------------------------------------------------------------------------------------------ */

/** One panorama section along the sections layer. */
export interface PanoramaSection {
  /** Start of the item on the items layer (px). */
  readonly start: number;
  /** Item width (px). */
  readonly width: number;
  /**
   * `true` for `orientation="horizontal"` items wider than the viewport: they pan freely inside and snap to
   * either edge; vertical items snap only to their start edge.
   */
  readonly wide: boolean;
}

export interface PanoramaGeometry {
  readonly sections: readonly PanoramaSection[];
  /** Sum of the item widths: one full turn when the items wrap. */
  readonly total: number;
  /** Minimum spacing that keeps both appearances of each section out of the same viewport. */
  readonly gap: number;
  /** Viewport width (px). */
  readonly viewport: number;
  /** Whether the items wrap from the last to the first (and back). */
  readonly wrap: boolean;
}

/** Lays out items end to end and decides whether they can wrap without showing one item twice. */
export function panoramaGeometry(
  items: readonly { width: number; horizontal: boolean }[],
  viewport: number,
  wrap = true,
): PanoramaGeometry {
  const contentWidth = items.reduce((sum, item) => sum + item.width, 0);
  const canWrap = wrap && items.length > 1 && contentWidth > viewport;
  const widest = Math.max(0, ...items.map(({ width }) => width));
  const gap = canWrap ? Math.max(0, (viewport + widest - contentWidth) / items.length) : 0;
  let start = 0;
  const sections = items.map(({ width, horizontal }) => {
    const section = { start, width, wide: horizontal && width > viewport };
    start += width + gap;
    return section;
  });
  return { sections, total: start, gap, viewport, wrap: canWrap };
}

/** Last position the items layer can rest at (the start of the last item, or the far edge without wrap). */
export function lastRest(geometry: PanoramaGeometry): number {
  const last = geometry.sections.at(-1);
  if (!last) return 0;
  const end = last.wide ? last.start + last.width - geometry.viewport : last.start;
  return geometry.wrap ? end : Math.max(0, Math.min(end, geometry.total - geometry.viewport));
}

/** Resting range [min, max] of a section: one point for vertical items, an interval for wide ones. */
export function restRange(geometry: PanoramaGeometry, index: number): readonly [number, number] {
  const section = geometry.sections[index];
  if (!section) return [0, 0];
  const end = section.wide ? section.start + section.width - geometry.viewport : section.start;
  if (geometry.wrap) return [section.start, end];
  const limit = Math.max(0, geometry.total - geometry.viewport);
  return [Math.min(section.start, limit), Math.min(end, limit)];
}

/** Index of the section that owns `position` (normalized into one turn when wrapping). */
export function sectionAt(geometry: PanoramaGeometry, position: number): number {
  const { sections, total } = geometry;
  if (sections.length === 0) return 0;
  const p = geometry.wrap ? wrapPosition(position, total) : position;
  let index = 0;
  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];
    if (section && p >= section.start - 0.5) index = i;
  }
  return index;
}

export interface PanoramaSettleInput {
  readonly geometry: PanoramaGeometry;
  /** Items-layer position at release (px, not normalized). */
  readonly position: number;
  /** Release velocity (px/ms); positive moves forward. */
  readonly velocity: number;
  /** Section selected when the gesture started. */
  readonly from: number;
}

export interface PanoramaSettle {
  /** Position to animate to (px, continuous with `position`: may lie outside one turn while wrapping). */
  readonly position: number;
  /** Section selected once the layer rests. */
  readonly index: number;
}

/**
 * Where the sections layer of a Metro panorama comes to rest after a pan:
 * - a flick moves to the neighboring section in its direction (wrapping from the last to the first);
 * - a slow pan rests on the nearest snap point;
 * - inside a wide (horizontal) section, content pans freely with inertia and snaps to either edge.
 */
export function settlePanorama({ geometry, position, velocity, from }: PanoramaSettleInput): PanoramaSettle {
  const count = geometry.sections.length;
  if (count === 0) return { position: 0, index: 0 };
  const total = geometry.total;
  // Work in the turn that contains the gesture's start section, so wrap targets stay continuous.
  const turn = geometry.wrap ? Math.floor((position - (geometry.sections[from]?.start ?? 0) + total / 2) / total) : 0;
  const base = turn * total;
  const candidates: { index: number; min: number; max: number }[] = [];
  for (const offset of [-1, 0, 1]) {
    const raw = from + offset;
    if (!geometry.wrap && (raw < 0 || raw >= count)) continue;
    const index = wrapIndex(raw, count);
    const shift = geometry.wrap ? Math.floor(raw / count) * total : 0;
    const [min, max] = restRange(geometry, index);
    candidates.push({ index, min: base + shift + min, max: base + shift + max });
  }
  const current = candidates.find((candidate) => candidate.index === wrapIndex(from, count));
  if (!current) return { position, index: from };

  const projected = position + inertiaDistance(velocity);
  const flick = Math.abs(velocity) >= flickVelocity;

  // Free panning inside a wide section while the projection stays inside it.
  if (current.max > current.min && projected >= current.min && projected <= current.max) {
    return { position: projected, index: current.index };
  }

  if (flick) {
    const direction = Math.sign(velocity);
    // A wide section first comes to rest at the edge it is moving toward.
    if (current.max > current.min) {
      if (direction > 0 && position < current.max - 1) return { position: current.max, index: current.index };
      if (direction < 0 && position > current.min + 1) return { position: current.min, index: current.index };
    }
    const next = candidates.find((candidate) =>
      direction > 0 ? candidate.min > current.max + 0.5 : candidate.max < current.min - 0.5,
    );
    if (next) return { position: direction > 0 ? next.min : next.max, index: next.index };
    return { position: direction > 0 ? current.max : current.min, index: current.index };
  }

  // Nearest snap: each candidate offers its start edge, and its end edge when wide.
  let best = { position: current.min, index: current.index, distance: Number.POSITIVE_INFINITY };
  for (const candidate of candidates) {
    for (const edge of candidate.max > candidate.min ? [candidate.min, candidate.max] : [candidate.min]) {
      const distance = Math.abs(edge - position);
      if (distance < best.distance) best = { position: edge, index: candidate.index, distance };
    }
    if (candidate.max > candidate.min && position > candidate.min && position < candidate.max) {
      return { position, index: candidate.index };
    }
  }
  return { position: best.position, index: best.index };
}

/** Position of the resting point that shows section `index`, reached from `position` the short way round. */
export function sectionTarget(geometry: PanoramaGeometry, index: number, position: number): number {
  const [min] = restRange(geometry, index);
  if (!geometry.wrap) return min;
  const total = geometry.total;
  const candidates = [-1, 0, 1].map((turn) => min + (Math.round(position / total) + turn) * total);
  return candidates.reduce((best, candidate) =>
    Math.abs(candidate - position) < Math.abs(best - position) ? candidate : best,
  );
}

/** Parallax layer (Panorama title or background). */
export interface ParallaxLayer {
  /** Layer content width (px). */
  readonly width: number;
  /**
   * Distance between the layer and its wrap copy (px). The background repeats seamlessly (period = width); the
   * title leaves through the start edge and its copy enters from the end edge (period ≥ width + viewport).
   */
  readonly period: number;
}

/**
 * Parallax rate of a layer: it crosses its own extra width while the items layer crosses from the first to
 * the last section, so wider layers move faster: the rate of motion is set by the width of the content layer
 * relative to the width of the layer (Metro Panorama guidance). A title narrower than the screen stays put.
 */
export function parallaxRate(layer: ParallaxLayer, geometry: PanoramaGeometry): number {
  const range = lastRest(geometry);
  if (range <= 0) return 0;
  return Math.max(0, layer.width - geometry.viewport) / range;
}

/**
 * Translation (px) of a parallax layer for an items-layer position. Between the last section and the wrap to
 * the first, the layer travels on to its copy, so it wraps without a jump.
 */
export function parallaxOffset(layer: ParallaxLayer, geometry: PanoramaGeometry, position: number): number {
  const last = lastRest(geometry);
  const rate = parallaxRate(layer, geometry);
  if (!geometry.wrap) return Math.min(Math.max(position, 0), last) * rate;
  const total = geometry.total;
  const p = wrapPosition(position, total);
  if (p <= last) return p * rate;
  const gap = total - last;
  const progress = gap > 0 ? (p - last) / gap : 1;
  return last * rate + (layer.period - last * rate) * progress;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Native scrolling with wrap copies                                                                            */
/* ------------------------------------------------------------------------------------------------------------ */

/**
 * Copies a wrapping scroller draws around the real items so a native, snapping scroll can run past either end:
 * the last item before the first, and as many items as fill one viewport after the last. When a scroll comes to
 * rest on a copy, the scroller jumps by one turn to the identical real item.
 */
export interface WrapCopies {
  /** Item indices drawn before the first item (in order). */
  readonly leading: readonly number[];
  /** Item indices drawn after the last item (in order). */
  readonly trailing: readonly number[];
  /** Width of the leading copies: the scroll position of the first real item. */
  readonly lead: number;
}

export function wrapCopies(widths: readonly number[], viewport: number, wrap: boolean): WrapCopies {
  const count = widths.length;
  if (!wrap || count < 2) return { leading: [], trailing: [], lead: 0 };
  const trailing: number[] = [];
  let covered = 0;
  for (let i = 0; covered < viewport && i < count * 2; i++) {
    trailing.push(i % count);
    covered += widths[i % count] ?? 0;
  }
  return { leading: [count - 1], trailing, lead: widths[count - 1] ?? 0 };
}

/** The same view inside the real items: positions on a copy move by one turn. */
export function canonicalPosition(position: number, total: number, tolerance = 0.5): number {
  if (total <= 0) return position;
  if (position < -tolerance) return position + total * Math.ceil((-position - tolerance) / total);
  if (position >= total - tolerance) return position - total * Math.floor((position + tolerance) / total);
  return position;
}

/** One keyframe of a scroll-linked animation: `offset` along the scroll range (0…1) and a translation in px. */
export interface LinearKeyframe {
  readonly offset: number;
  readonly value: number;
}

/**
 * Keyframes that reproduce a piecewise-linear function of the scroll position on a scroll timeline. `fn` must
 * be linear between consecutive `breakpoints`; positions are measured like `fn`'s input and `min…max` is the
 * scroll range in the same coordinates.
 */
export function linearKeyframes(
  fn: (position: number) => number,
  breakpoints: readonly number[],
  min: number,
  max: number,
): LinearKeyframe[] {
  if (max <= min) return [{ offset: 0, value: fn(min) }];
  const points = [min, max, ...breakpoints.filter((point) => point > min && point < max)].toSorted((a, b) => a - b);
  const unique = points.filter((point, index) => index === 0 || point - (points[index - 1] ?? point) > 1e-6);
  return unique.map((point) => ({ offset: (point - min) / (max - min), value: fn(point) }));
}

/**
 * Translation of a parallax layer at any scroll position, unwrapped across turns: on the leading copies the
 * layer shows its copy one period before, on the trailing copies its copy one period after, so a scroll-linked
 * animation stays continuous through the wrap.
 */
export function unwrappedParallax(layer: ParallaxLayer, geometry: PanoramaGeometry, position: number): number {
  if (!geometry.wrap) return parallaxOffset(layer, geometry, position);
  const total = geometry.total;
  const turns = Math.floor(position / total);
  return parallaxOffset(layer, geometry, position - turns * total) + turns * layer.period;
}

/** Positions where {@link unwrappedParallax} changes slope. */
export function parallaxBreakpoints(geometry: PanoramaGeometry): number[] {
  const last = lastRest(geometry);
  if (!geometry.wrap) return [0, last];
  const total = geometry.total;
  return [-total, -total + last, 0, last, total, total + last, 2 * total];
}

/**
 * Header of a wide (horizontal) section: while the section pans under the screen, its header travels along at
 * half the speed so it stays readable (Metro Panorama section titles move at a different rate).
 */
export function headerDrift(geometry: PanoramaGeometry, index: number, position: number): number {
  const section = geometry.sections[index];
  if (!section?.wide) return 0;
  const range = section.width - geometry.viewport;
  const total = geometry.total;
  // The copy of the section closest to the position decides.
  const shift = geometry.wrap ? Math.round((position - section.start - range / 2) / total) * total : 0;
  return Math.min(Math.max(position - section.start - shift, 0), range) / 2;
}

/** Positions where {@link headerDrift} changes slope. */
export function headerBreakpoints(geometry: PanoramaGeometry, index: number): number[] {
  const section = geometry.sections[index];
  if (!section?.wide) return [];
  const end = section.start + section.width - geometry.viewport;
  const turns = geometry.wrap ? [-1, 0, 1] : [0];
  return turns.flatMap((turn) => [
    section.start + turn * geometry.total,
    end + turn * geometry.total,
    (section.start + end) / 2 + (turn + 0.5) * geometry.total,
  ]);
}
