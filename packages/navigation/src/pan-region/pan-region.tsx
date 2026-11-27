import { byMarker, classes, mergeRefs, visibleAnchor } from "@nmnmcc/metro-core";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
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

function responsiveContainer(region: HTMLElement): HTMLElement | null {
  for (let ancestor = region.parentElement; ancestor; ancestor = ancestor.parentElement) {
    const { containerName, containerType } = getComputedStyle(ancestor);
    if (/\b(?:inline-size|size)\b/u.test(containerType) && containerName.split(/\s+/u).includes("metro")) {
      return ancestor;
    }
  }
  return null;
}

function verticalViewport(region: HTMLElement): DOMRect | null {
  let top = 0;
  let bottom = window.innerHeight;
  for (
    let element: HTMLElement | null = region;
    element && element !== document.documentElement;
    element = element.parentElement
  ) {
    if (getComputedStyle(element).overflowY === "visible") continue;
    const start = element.getBoundingClientRect().top + element.clientTop;
    top = Math.max(top, start);
    bottom = Math.min(bottom, start + element.clientHeight);
  }
  return bottom > top ? new DOMRect(0, top, window.innerWidth, bottom - top) : null;
}

function focusInView(item: HTMLElement, region: HTMLElement, horizontal: boolean): boolean {
  const viewport = verticalViewport(region);
  const bounds = item.getBoundingClientRect();
  if (!viewport || !bounds.width || !bounds.height || bounds.bottom <= viewport.top || bounds.top >= viewport.bottom)
    return false;
  if (!horizontal) return true;
  const { left, right } = region.getBoundingClientRect();
  return bounds.right > left && bounds.left < right;
}

/**
 * Horizontal pan surface for wide Metro pages (METRO.md §2.2, §7.2, §9.1):
 * - the vertical mouse wheel pans sideways; Shift, Ctrl and Alt wheels and nested native scrollers keep theirs;
 * - while focused, Left/Right, Page Up/Down and Home/End pan the region;
 * - when the axis changes (window resize), the focused or first visible `data-metro-anchor` item is brought back
 *   into view so the user keeps their place. Resizing along the same axis keeps a visible focused item in view.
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
  const regionRef = useMemo(() => mergeRefs(localRef, ref, scrollRef), [ref, scrollRef]);
  const [horizontal, setHorizontal] = useState(false);
  const axis = useRef<boolean | null>(null);
  const savedAnchor = useRef<string | null>(null);

  useLayoutEffect(() => {
    const region = localRef.current;
    if (!region) return;
    const container = orientation === "responsive" ? responsiveContainer(region) : null;
    let width = region.clientWidth;
    let containerWidth = container?.clientWidth;
    let visibleFocus: HTMLElement | null = null;
    const pans = (): boolean => orientation !== "vertical" && getComputedStyle(region).overflowX === "auto";
    const focused = (): { item: HTMLElement; anchor: HTMLElement } | null => {
      const item = region.ownerDocument.activeElement;
      const anchor = item?.closest<HTMLElement>("[data-metro-anchor]");
      return item instanceof HTMLElement && anchor && region.contains(anchor) ? { item, anchor } : null;
    };

    const remember = (): void => {
      // Browsers can report a scroll caused by the new layout before the resize observer runs.
      if (pans() !== axis.current || region.clientWidth !== width || container?.clientWidth !== containerWidth) return;
      const active = focused();
      visibleFocus = active && focusInView(active.item, region, axis.current) ? active.item : null;
      if (active) {
        savedAnchor.current = active.anchor.dataset["metroAnchor"] ?? null;
        return;
      }
      const rect = axis.current ? region.getBoundingClientRect() : verticalViewport(region);
      const visible = rect && visibleAnchor(region, rect, axis.current ? "horizontal" : "vertical");
      if (visible) savedAnchor.current = visible.dataset["metroAnchor"] ?? null;
    };

    const rememberAncestorScroll = (event: Event): void => {
      if (event.target instanceof Node && event.target !== region && event.target.contains(region)) remember();
    };

    const layout = (): void => {
      const next = pans();
      const previous = axis.current;
      const currentWidth = region.clientWidth;
      const currentContainerWidth = container?.clientWidth;
      const resized = width !== currentWidth || containerWidth !== currentContainerWidth;
      width = currentWidth;
      containerWidth = currentContainerWidth;
      const item = focused()?.item;
      if (previous !== next) {
        axis.current = next;
        setHorizontal(next);
        if (previous !== null) {
          const target = item ?? byMarker(region, "anchor", savedAnchor.current);
          target?.scrollIntoView({ block: "nearest", inline: "start", behavior: "instant" });
        }
      } else if (resized && item && item === visibleFocus && !focusInView(item, region, next)) {
        item.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      }
      remember();
    };

    const wheel = (event: WheelEvent): void => {
      if (
        !axis.current ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)
      )
        return;
      if (event.target instanceof Element && event.target.closest("textarea,select,[data-metro-native-scroll]")) return;
      const direction = getComputedStyle(region).direction === "rtl" ? -1 : 1;
      const from = region.scrollLeft;
      region.scrollLeft += wheelPixels(event.deltaY, event.deltaMode, region.clientWidth) * direction;
      if (region.scrollLeft !== from) event.preventDefault();
    };

    const observer = new ResizeObserver(layout);
    observer.observe(region);
    if (container) observer.observe(container);
    window.addEventListener("scroll", rememberAncestorScroll, { capture: true, passive: true });
    region.addEventListener("scroll", remember, { passive: true });
    region.addEventListener("focusin", remember);
    region.addEventListener("wheel", wheel, { passive: false });
    layout();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", rememberAncestorScroll, true);
      region.removeEventListener("scroll", remember);
      region.removeEventListener("focusin", remember);
      region.removeEventListener("wheel", wheel);
    };
  }, [orientation]);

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
      ref={regionRef}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the public DOM ref is an HTMLDivElement
      role="region"
      aria-label={label}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users need to focus the scroll area
      tabIndex={horizontal ? 0 : undefined}
      className={classes("metro-pan", `metro-pan--${orientation}`, className)}
      data-metro-pan=""
      onKeyDown={keyDown}
    >
      <div className={classes("metro-pan-content", contentClassName)}>{children}</div>
    </div>
  );
}
