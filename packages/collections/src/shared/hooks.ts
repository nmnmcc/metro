import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import { ITEM_KEY } from "./use-items-view.js";

/** Resolved CSS lengths, in CSS px, keyed by property name. */
export type CssLengths = ReadonlyMap<string, number>;

const none: CssLengths = new Map();

/** A computed length ("12.5 px") as a number of CSS px; 0 when unset. */
function toPx(value: string): number {
  return Number(value.trim().replace(/px$/u, "")) || 0;
}

/**
 * Read CSS token lengths as CSS pixels so layout code uses the same gaps, heading sizes, and phone units as the
 * styles. The custom properties use the `<length>` type, so the browser gives fixed lengths. Read them again after
 * a resize. Pass a constant `properties` array.
 */
export function useCssLengths(ref: RefObject<HTMLElement | null>, properties: readonly string[]): CssLengths {
  const [values, setValues] = useState<CssLengths>(none);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const read = (): void => {
      const style = getComputedStyle(element);
      const next = new Map(properties.map((name) => [name, toPx(style.getPropertyValue(name))]));
      setValues((previous) => (properties.every((name) => previous.get(name) === next.get(name)) ? previous : next));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, properties]);
  return values;
}

export interface LoadMoreOptions {
  viewport: RefObject<HTMLElement | null>;
  axis: "vertical" | "horizontal";
  enabled: boolean;
  /** Changes each time items are added, so a new request can follow. */
  count: number;
  /** Viewports before the end at which to request more (0 = when the end comes into view). */
  threshold: number;
  onLoadMore?: (() => void) | undefined;
}

/**
 * Incremental loading: requests the next batch once the user scrolls within `threshold` viewports of the end, at
 * most once per batch, while loading only the area that needs it.
 */
export function useLoadMore({ viewport, axis, enabled, count, threshold, onLoadMore }: LoadMoreOptions): void {
  const requested = useRef(-1);
  useEffect(() => {
    const element = viewport.current;
    if (!element || !enabled || !onLoadMore || requested.current === count) return;
    const check = (): void => {
      if (requested.current === count) return;
      const size = axis === "vertical" ? element.clientHeight : element.clientWidth;
      if (size === 0) return;
      const position = axis === "vertical" ? element.scrollTop : Math.abs(element.scrollLeft);
      const total = axis === "vertical" ? element.scrollHeight : element.scrollWidth;
      if (position + size * (1 + Math.max(0, threshold)) >= total - 1) {
        requested.current = count;
        onLoadMore();
      }
    };
    check();
    element.addEventListener("scroll", check, { passive: true });
    const observer = new ResizeObserver(check);
    observer.observe(element);
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", check);
    };
  }, [viewport, count, enabled, axis, threshold, onLoadMore]);
}

interface GridPosition {
  readonly axis: "horizontal" | "vertical";
  readonly key: string;
  readonly focused: boolean;
}

export type GridPositionRef = RefObject<GridPosition | null>;

/** Keeps the item in view when GridView replaces its scrolling layout. */
export function useGridPosition(
  positionRef: GridPositionRef | undefined,
  viewport: RefObject<HTMLElement | null>,
  axis: GridPosition["axis"],
  ready: boolean,
  restore: (key: string, focus: boolean) => void,
): void {
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!positionRef || !element) return;
    return () => {
      const selector = `[${ITEM_KEY}]`;
      const active = element.ownerDocument.activeElement?.closest(selector) ?? null;
      const focused = element.contains(active);
      const bounds = element.getBoundingClientRect();
      const anchor = focused
        ? active
        : Array.from(element.querySelectorAll(selector)).find((item) => {
            const tile = item.getBoundingClientRect();
            return axis === "horizontal"
              ? tile.right > bounds.left && tile.left < bounds.right
              : tile.bottom > bounds.top && tile.top < bounds.bottom;
          });
      const key = anchor?.getAttribute(ITEM_KEY) ?? null;
      if (key !== null) positionRef.current = { axis, key, focused };
    };
  }, [axis, positionRef, viewport]);

  useLayoutEffect(() => {
    const saved = positionRef?.current;
    if (!ready || !positionRef || !saved || saved.axis === axis) return;
    positionRef.current = null;
    const doc = viewport.current?.ownerDocument;
    restore(saved.key, saved.focused && doc?.activeElement === doc?.body);
  }, [axis, positionRef, ready, restore, viewport]);
}
