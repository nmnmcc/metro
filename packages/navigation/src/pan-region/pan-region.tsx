import { byMarker, classes, mergeRefs, visibleAnchor } from "@nmnmcc/metro-core";
import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, ReactElement, RefObject } from "react";
import { wheelPixels } from "../gesture/wheel.js";

/** Scroll axis of a pan region. `responsive` pans sideways in wide views (≥ 80em) and scrolls down otherwise. */
export type PanOrientation = "responsive" | "horizontal" | "vertical";

export interface PanRegionProps extends ComponentPropsWithRef<"div"> {
  /** Accessible name of the scroll region (it is a keyboard-focusable `region` while it pans sideways). */
  label: string;
  orientation?: PanOrientation;
  /** Receives the scrolling element (for view-state restore). */
  scrollRef?: RefObject<HTMLDivElement | null>;
  /** Class name of the inner content row. */
  contentClassName?: string;
}

/** Keyboard pan step (px) for the arrow keys: three 20 px grid units. */
const arrowStep = 60;

/**
 * Horizontal pan surface for wide Metro pages (METRO.md §2.2, §7.2, §9.1):
 * - the vertical mouse wheel pans sideways; Shift, Ctrl and Alt wheels and nested native scrollers keep theirs;
 * - while focused, Left/Right, Page Up/Down and Home/End pan the region;
 * - when the axis changes (window resize), the focused or first visible `data-metro-anchor` item is brought back
 *   into view so the user keeps their place.
 */
export function PanRegion({
  label,
  orientation = "responsive",
  scrollRef,
  contentClassName,
  children,
  className,
  onKeyDown,
  ref,
  ...props
}: PanRegionProps): ReactElement {
  const localRef = useRef<HTMLDivElement>(null);
  const [horizontal, setHorizontal] = useState(false);
  const savedAnchor = useRef<string | null>(null);

  useLayoutEffect(() => {
    const region = localRef.current;
    if (!region) return;
    if (scrollRef) scrollRef.current = region;
    const pans = (): boolean => getComputedStyle(region).overflowX === "auto";
    let axis = pans();
    setHorizontal(axis);

    const remember = (): void => {
      const rect = axis ? region.getBoundingClientRect() : new DOMRect(0, 0, window.innerWidth, window.innerHeight);
      const active = region.contains(document.activeElement) ? document.activeElement : null;
      savedAnchor.current =
        active?.closest("[data-metro-anchor]")?.getAttribute("data-metro-anchor") ??
        visibleAnchor(region, rect, axis ? "horizontal" : "vertical")?.getAttribute("data-metro-anchor") ??
        savedAnchor.current;
    };

    const layout = (): void => {
      const next = pans();
      if (axis === next) return;
      axis = next;
      setHorizontal(next);
      byMarker(region, "anchor", savedAnchor.current)?.scrollIntoView({ block: "nearest", inline: "start" });
    };

    const wheel = (event: WheelEvent): void => {
      if (!axis || event.ctrlKey || event.altKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY))
        return;
      if (event.target instanceof Element && event.target.closest("textarea,select,[data-metro-native-scroll]")) return;
      const direction = getComputedStyle(region).direction === "rtl" ? -1 : 1;
      const from = region.scrollLeft;
      region.scrollLeft += wheelPixels(event.deltaY, event.deltaMode, region.clientWidth) * direction;
      if (region.scrollLeft !== from) event.preventDefault();
    };

    const observer = new ResizeObserver(layout);
    observer.observe(region);
    window.addEventListener("scroll", remember, { passive: true });
    region.addEventListener("scroll", remember, { passive: true });
    region.addEventListener("focusin", remember);
    region.addEventListener("wheel", wheel, { passive: false });
    remember();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", remember);
      region.removeEventListener("scroll", remember);
      region.removeEventListener("focusin", remember);
      region.removeEventListener("wheel", wheel);
    };
  }, [scrollRef]);

  const keyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    onKeyDown?.(event);
    if (!horizontal || event.defaultPrevented || event.target !== event.currentTarget) return;
    const region = event.currentTarget;
    const direction = getComputedStyle(region).direction === "rtl" ? -1 : 1;
    const range = region.scrollWidth - region.clientWidth;
    const places: Record<string, number> = {
      ArrowLeft: region.scrollLeft - arrowStep,
      ArrowRight: region.scrollLeft + arrowStep,
      Home: 0,
      End: direction * range,
      PageUp: region.scrollLeft - direction * region.clientWidth,
      PageDown: region.scrollLeft + direction * region.clientWidth,
    };
    const left = Object.hasOwn(places, event.key) ? places[event.key] : undefined;
    if (left === undefined) return;
    event.preventDefault();
    region.scrollLeft = left;
  };

  return (
    <div
      {...props}
      ref={mergeRefs(localRef, ref)}
      role="region"
      aria-label={label}
      tabIndex={horizontal ? 0 : undefined}
      className={classes("metro-pan", `metro-pan--${orientation}`, className)}
      data-metro-pan=""
      onKeyDown={keyDown}
    >
      <div className={classes("metro-pan-content", contentClassName)}>{children}</div>
    </div>
  );
}
