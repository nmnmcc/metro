import type { ReactNode } from "react";

/** One wedge of a radial menu, as plain data. */
export interface RadialMenuItemData {
  /** Stable key, unique within its ring. */
  readonly id: string;
  /** Name read by assistive technology and shown as the hint under the menu. */
  readonly label: string;
  /** Glyph drawn in the wedge. */
  readonly icon?: ReactNode;
  /** Short text drawn instead of an icon, such as a font size on a dial. */
  readonly text?: string | undefined;
  /** A CSS color drawn as a square swatch, such as a pen color on a dial. `transparent` draws "none". */
  readonly swatch?: string | undefined;
  /** Runs the command and closes the menu. A wedge with both `onSelect` and `items` gets a rim arrow for its ring. */
  readonly onSelect?: (() => void) | undefined;
  /** Slots of the wedge's own ring, clockwise from the top. `null` leaves a slot empty. */
  readonly items?: readonly (RadialMenuItemData | null)[] | undefined;
  /** Makes the wedge's ring a dial: it picks one value, and sweeping around it previews the value in the center. */
  readonly dial?: boolean | undefined;
  /** On or off for a command such as Bold; the picked value on a dial. Leave it out for a plain command. */
  readonly checked?: boolean | undefined;
  readonly disabled?: boolean | undefined;
}

/** A ring of slots: the main ring, or the ring a wedge opens. */
export interface RadialRing {
  readonly id: string;
  readonly label: string;
  readonly items: readonly (RadialMenuItemData | null)[];
  readonly dial: boolean;
}

/** A focus stop in a ring: the wedge itself, or the rim arrow of a wedge that also runs a command. */
export interface RadialStop {
  readonly slot: number;
  readonly part: "item" | "more";
}

/** Where a pointer is over the open menu. */
export type RadialZone =
  | { readonly kind: "center" }
  | { readonly kind: "slot"; readonly slot: number; readonly rim: boolean; readonly outside: boolean };

export interface RadialPoint {
  readonly x: number;
  readonly y: number;
}

/** Radius of the open menu, in CSS px. */
export const outerRadius = 150;
/** Where the rim band starts. A release past it opens the wedge's ring. */
export const rimRadius = 120;
/** Radius of the center button area. */
export const innerRadius = 36;
/** Distance from the center to a wedge's glyph. */
export const itemRadius = 80;
/** Distance a press from the center must travel to count as a flick onto a wedge. */
export const flickDistance = 30;
/** Gap kept between the open menu and the window edge. */
export const edgeGap = 8;

/** A point at `angle` degrees (0 is to the right, clockwise) and `radius` from the origin. */
export function polar(angle: number, radius: number): RadialPoint {
  const radians = (angle * Math.PI) / 180;
  return { x: Math.cos(radians) * radius, y: Math.sin(radians) * radius };
}

/** SVG path of the ring segment between `from` and `to` degrees and radii `r1` and `r2`, centered in the face. */
export function wedgePath(from: number, to: number, r1: number, r2: number): string {
  const o = outerRadius;
  const a = polar(from, r2);
  const b = polar(to, r2);
  const c = polar(to, r1);
  const d = polar(from, r1);
  const span = to - from;
  const large = span > 180 && span < 360 ? 1 : 0;
  const arc = (radius: number, sweep: 0 | 1, point: RadialPoint): string =>
    `A ${radius} ${radius} 0 ${large} ${sweep} ${point.x + o} ${point.y + o}`;
  const commands = [`M ${a.x + o} ${a.y + o}`];
  // SVG omits an arc whose endpoints coincide, so a complete ring uses two semicircles per edge.
  if (span === 360) commands.push(arc(r2, 1, polar(from + 180, r2)));
  commands.push(arc(r2, 1, b), `L ${c.x + o} ${c.y + o}`);
  if (span === 360) commands.push(arc(r1, 0, polar(from + 180, r1)));
  commands.push(arc(r1, 0, d), "Z");
  return commands.join(" ");
}

/** Angle of a slot's middle: slot 0 is at the top, and slots go clockwise. */
export function slotAngle(slot: number, count: number): number {
  return -90 + slot * (360 / count);
}

/** Whether a wedge both runs a command and opens a ring, so its ring needs a separate rim arrow. */
export function hasBoth(item: RadialMenuItemData): boolean {
  return Boolean(item.onSelect && item.items);
}

/** Keyboard stops of a ring in clockwise order. */
export function stopsOf(ring: RadialRing): RadialStop[] {
  return ring.items.flatMap((item, slot): RadialStop[] => {
    if (!item) return [];
    return hasBoth(item)
      ? [
          { slot, part: "item" },
          { slot, part: "more" },
        ]
      : [{ slot, part: "item" }];
  });
}

/** The ring a path of wedge ids leads to. A path that no longer matches stops at the last ring it reached. */
export function findRing(root: RadialRing, path: readonly string[]): RadialRing {
  let ring = root;
  for (const id of path) {
    const item = ring.items.find((entry) => entry?.id === id);
    if (!item?.items) return ring;
    ring = { id: item.id, label: item.label, items: item.items, dial: item.dial ?? false };
  }
  return ring;
}

/** How much of the menu's standard diameter fits inside a `width` × `height` window. */
export function fitScale(width: number, height: number): number {
  return Math.min(1, Math.max(0, Math.min(width, height) - 2 * edgeGap) / (2 * outerRadius));
}

/** Keeps the menu inside a `width` × `height` window, given the radius of its current face. */
export function clampCenter(
  point: RadialPoint,
  width: number,
  height: number,
  radius: number = outerRadius,
): RadialPoint {
  const clamp = (value: number, size: number): number => {
    const min = Math.min(radius + edgeGap, size / 2);
    return Math.min(Math.max(value, min), size - min);
  };
  return { x: clamp(point.x, width), y: clamp(point.y, height) };
}

/** The zone under a pointer at `point` for a ring of `count` slots around `center`. */
export function zoneAt(point: RadialPoint, center: RadialPoint, count: number, rtl: boolean, scale = 1): RadialZone {
  const dx = (point.x - center.x) * (rtl ? -1 : 1);
  const dy = point.y - center.y;
  const distance = Math.hypot(dx, dy) / scale;
  if (distance < innerRadius || count === 0) return { kind: "center" };
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  const slot = ((Math.round(angle / (360 / count)) % count) + count) % count;
  return { kind: "slot", slot, rim: distance >= rimRadius, outside: distance > outerRadius };
}
