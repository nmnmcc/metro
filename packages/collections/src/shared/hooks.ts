import { useEvent } from "@nmnmcc/metro-core";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

/** Resolved CSS lengths, in CSS px, keyed by property name. */
export type CssLengths = ReadonlyMap<string, number>;

const none: CssLengths = new Map();

/** A computed length ("12.5px") as a number of CSS px; 0 when unset. */
function toPx(value: string): number {
  return Number(value.trim().replace(/px$/u, "")) || 0;
}

/**
 * Reads lengths that CSS resolves from theme tokens (gaps, header sizes, the phone layout unit) as CSS px, so
 * layout math in script uses exactly the values the stylesheet defines for the current platform. The custom
 * properties are registered as `<length>`, so they compute to absolute lengths. Re-reads on resize.
 * Pass a constant `properties` array.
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
  /** Changes whenever items are added, so a new request can follow. */
  count: number;
  /** Viewports before the end at which to request more (0 = when the end comes into view). */
  threshold: number;
  onLoadMore?: (() => void) | undefined;
}

/**
 * Incremental loading: requests the next batch once the user scrolls within `threshold` viewports of the end,
 * at most once per batch, while loading only the area that needs it (METRO.md §1, §6.3).
 */
export function useLoadMore({ viewport, axis, enabled, count, threshold, onLoadMore }: LoadMoreOptions): void {
  const requested = useRef(-1);
  const check = useEvent(() => {
    const element = viewport.current;
    if (!element || !enabled || !onLoadMore || requested.current === count) return;
    const size = axis === "vertical" ? element.clientHeight : element.clientWidth;
    const position = axis === "vertical" ? element.scrollTop : Math.abs(element.scrollLeft);
    const total = axis === "vertical" ? element.scrollHeight : element.scrollWidth;
    if (position + size * (1 + Math.max(0, threshold)) >= total - 1) {
      requested.current = count;
      onLoadMore();
    }
  });
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    check();
    element.addEventListener("scroll", check, { passive: true });
    return () => element.removeEventListener("scroll", check);
  }, [viewport, check]);
  // A new batch (count) or re-enabling may leave the end still in view: check again.
  useEffect(() => {
    if (enabled && count >= 0) check();
  }, [count, enabled, check]);
}
