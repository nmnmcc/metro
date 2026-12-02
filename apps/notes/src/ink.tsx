import type { ReactElement } from "react";

import type { Stroke } from "./model.js";

export function strokePath(points: readonly number[]): string {
  const count = points.length / 2;
  if (count === 0) return "";
  const x0 = points[0] ?? 0;
  const y0 = points[1] ?? 0;
  if (count === 1) return `M ${x0} ${y0} l 0.01 0`;
  let path = `M ${x0} ${y0}`;
  for (let index = 1; index < count - 1; index += 1) {
    const x = points[index * 2] ?? 0;
    const y = points[index * 2 + 1] ?? 0;
    const nx = points[index * 2 + 2] ?? x;
    const ny = points[index * 2 + 3] ?? y;
    path += ` Q ${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}`;
  }
  path += ` L ${points.at(-2) ?? 0} ${points.at(-1) ?? 0}`;
  return path;
}

export function hitsStroke(stroke: Stroke, x: number, y: number, radius: number): boolean {
  const reach = radius + stroke.width / 2;
  const { points } = stroke;
  for (let index = 0; index + 1 < points.length; index += 2) {
    const ax = points[index] ?? 0;
    const ay = points[index + 1] ?? 0;
    const bx = points[index + 2] ?? ax;
    const by = points[index + 3] ?? ay;
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length));
    if (Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay))) <= reach) return true;
  }
  return false;
}

export interface InkLayerProps {
  readonly strokes: readonly Stroke[];
  readonly live: Stroke | null;
  readonly width: number;
  readonly height: number;
  readonly fit: boolean;
}

export function InkLayer({ strokes, live, width, height, fit }: InkLayerProps): ReactElement {
  const all = live ? [...strokes, live] : strokes;
  return (
    <svg
      className="page-ink"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      data-fit={fit || undefined}
      aria-hidden="true"
    >
      {all.map((stroke) => (
        <path
          key={stroke.id}
          d={strokePath(stroke.points)}
          stroke={stroke.color}
          strokeWidth={stroke.width}
          strokeOpacity={stroke.highlighter ? 0.45 : 1}
          strokeLinecap={stroke.highlighter ? "square" : "round"}
          strokeLinejoin="round"
          fill="none"
        />
      ))}
    </svg>
  );
}
