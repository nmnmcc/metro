/** Edges a shell surface can attach to. `start`/`end` follow the writing direction. */
export type ShellEdge = "top" | "bottom" | "start" | "end";

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Viewport {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Width of the band along a screen edge where a touch counts as an edge swipe. Windows 8 recognizes edge
 * swipes that start on the bezel or within the outermost few pixels; 18 CSS px also covers touch screens
 * whose edge cannot be hit exactly.
 */
export const EDGE_ZONE = 18;

/** Inward travel that commits an edge swipe (about 12 mm at 96 CSS px/in, the Windows 8 threshold). */
export const EDGE_TRAVEL = 45;

/** Physical side of a logical edge for a writing direction. */
export function physicalEdge(edge: ShellEdge, dir: "ltr" | "rtl"): "top" | "bottom" | "left" | "right" {
  if (edge === "top" || edge === "bottom") return edge;
  return (edge === "end") === (dir === "ltr") ? "right" : "left";
}

/** Distance (CSS px) from a point to an edge of the viewport; negative outside it. */
export function distanceToEdge(point: Point, edge: ShellEdge, viewport: Viewport, dir: "ltr" | "rtl"): number {
  switch (physicalEdge(edge, dir)) {
    case "top":
      return point.y - viewport.top;
    case "bottom":
      return viewport.top + viewport.height - point.y;
    case "left":
      return point.x - viewport.left;
    case "right":
      return viewport.left + viewport.width - point.x;
  }
}

/** The edge a touch started on, if it started inside the edge zone. */
export function edgeAt(
  point: Point,
  edges: readonly ShellEdge[],
  viewport: Viewport,
  dir: "ltr" | "rtl",
  zone: number = EDGE_ZONE,
): ShellEdge | undefined {
  if (
    point.x < viewport.left ||
    point.x > viewport.left + viewport.width ||
    point.y < viewport.top ||
    point.y > viewport.top + viewport.height
  ) {
    return undefined;
  }
  return edges.find((edge) => {
    const distance = distanceToEdge(point, edge, viewport, dir);
    return distance >= 0 && distance <= zone;
  });
}

/**
 * Whether a touch that started on `edge` and ended at `end` is an inward edge swipe: it travelled at least
 * `travel` away from the edge, mostly at a right angle to it.
 */
export function isEdgeSwipe(
  start: Point,
  end: Point,
  edge: ShellEdge,
  dir: "ltr" | "rtl",
  travel: number = EDGE_TRAVEL,
): boolean {
  const side = physicalEdge(edge, dir);
  const vertical = side === "top" || side === "bottom";
  const along = vertical ? end.y - start.y : end.x - start.x;
  const inward = side === "top" || side === "left" ? along : -along;
  const across = Math.abs(vertical ? end.x - start.x : end.y - start.y);
  return inward >= travel && across < inward;
}
