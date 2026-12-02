import { classes, mergeRefs, useSize } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { createContext, use, useMemo, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

import { fitLanes } from "../grid-view/layout.js";
import { useCssLengths } from "../shared/hooks.js";

export interface TileGridProps extends ComponentPropsWithRef<"div"> {
  /**
   * `vertical` (default): tiles fill each column top to bottom, then wrap to the next column (a panel that pans
   * sideways, like Start). `horizontal`: tiles fill each row along the inline axis, then wrap downwards.
   */
  orientation?: "vertical" | "horizontal" | undefined;
  /** Width of one cell in platform px (scaled on phone). A tile spanning n columns is n cells plus the gaps. */
  cellWidth?: number | undefined;
  /** Height of one cell in platform px (scaled on phone). */
  cellHeight?: number | undefined;
  /**
   * Rows (vertical) or columns (horizontal) before wrapping. The default is as many as fit the panel's height
   * (vertical) or width (horizontal).
   */
  lanes?: number | undefined;
}

export interface TileGridItemProps extends ComponentPropsWithRef<"div"> {
  /** Rows this tile spans (clamped to the panel's rows in vertical orientation). */
  rowSpan?: number | undefined;
  /** Columns this tile spans (clamped to the panel's columns in horizontal orientation). */
  colSpan?: number | undefined;
}

const cssLengths = ["row-gap", "column-gap", "--metro-wp"] as const;

const LanesContext = createContext<{ lanes: number; orientation: "vertical" | "horizontal" }>({
  lanes: Number.POSITIVE_INFINITY,
  orientation: "vertical",
});

function cell(value: number): string {
  return `calc(${value} * var(--metro-wp))`;
}

function whole(value: number): number {
  return Math.max(1, Number.isFinite(value) ? Math.floor(value) : 1);
}

/**
 * TileGrid puts different tile sizes on a grid of equal cells, like Start. A tile sets how many rows and columns
 * it covers. CSS grid uses dense auto-flow, so each tile takes the first open space it fits. Small tiles can fill
 * gaps left by large ones. The gap is 10 px.
 */
export function TileGrid({
  orientation = "vertical",
  cellWidth = 150,
  cellHeight = 150,
  lanes: lanesProp,
  className,
  style,
  ref,
  children,
  ...props
}: TileGridProps): ReactElement {
  const element = useRef<HTMLDivElement | null>(null);
  const attachRef = useMemo(() => mergeRefs(element, ref), [ref]);
  const size = useSize(element);
  const lengths = useCssLengths(element, cssLengths);
  const wp = lengths.get("--metro-wp") ?? 1;
  const vertical = orientation === "vertical";
  const gap = lengths.get(vertical ? "row-gap" : "column-gap") ?? 10 * wp;
  const available = vertical ? size.height : size.width;
  const lanes =
    lanesProp !== undefined && Number.isFinite(lanesProp) && lanesProp > 0
      ? whole(lanesProp)
      : fitLanes(available, (vertical ? cellHeight : cellWidth) * wp, gap);
  const tracks = `repeat(${lanes}, ${cell(vertical ? cellHeight : cellWidth)})`;
  const layout = useMemo(() => ({ lanes, orientation }), [lanes, orientation]);
  const merged: MetroStyle = vertical
    ? { gridTemplateRows: tracks, gridAutoColumns: cell(cellWidth), ...style }
    : { gridTemplateColumns: tracks, gridAutoRows: cell(cellHeight), ...style };
  return (
    <LanesContext value={layout}>
      <div
        ref={attachRef}
        {...props}
        className={classes("metro-tile-grid", className)}
        data-orientation={orientation}
        style={merged}
      >
        {children}
      </div>
    </LanesContext>
  );
}

/** A tile in a TileGrid, spanning `rowSpan` × `colSpan` cells. */
export function TileGridItem({
  rowSpan = 1,
  colSpan = 1,
  className,
  style,
  ...props
}: TileGridItemProps): ReactElement {
  const { lanes, orientation } = use(LanesContext);
  const rows = orientation === "vertical" ? Math.min(lanes, whole(rowSpan)) : whole(rowSpan);
  const columns = orientation === "horizontal" ? Math.min(lanes, whole(colSpan)) : whole(colSpan);
  return (
    <div
      {...props}
      className={classes("metro-tile-grid-item", className)}
      style={{ gridRow: `span ${rows}`, gridColumn: `span ${columns}`, ...style }}
    />
  );
}
