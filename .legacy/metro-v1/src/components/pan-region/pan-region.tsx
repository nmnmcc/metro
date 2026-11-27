import type { ComponentPropsWithRef, ReactElement, RefObject } from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { classes } from "../../internal/classes.js";
import { byMarker, visibleAnchor } from "../../internal/view.js";

export interface PanRegionProps extends ComponentPropsWithRef<"div"> {
  label: string;
  scrollRef?: RefObject<HTMLDivElement | null>;
}

export function PanRegion({
  label,
  children,
  className,
  scrollRef,
  onKeyDown,
  ...props
}: PanRegionProps): ReactElement {
  const localRef = useRef<HTMLDivElement>(null);
  const ref = scrollRef ?? localRef;
  const [horizontal, setHorizontal] = useState(false);
  const savedAnchor = useRef<string | null>(null);

  useLayoutEffect(() => {
    const region = ref.current;
    if (!region) return;
    let axis = getComputedStyle(region).overflowX === "auto";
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
      const next = getComputedStyle(region).overflowX === "auto";
      if (axis === next) return;
      axis = next;
      setHorizontal(next);
      byMarker(region, "anchor", savedAnchor.current)?.scrollIntoView({ block: "nearest", inline: "start" });
    };

    const wheel = (event: WheelEvent): void => {
      if (!axis || event.ctrlKey || event.altKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY))
        return;
      if (event.target instanceof Element && event.target.closest("textarea,select,[data-metro-native-scroll]")) return;
      const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? region.clientWidth : 1;
      const direction = getComputedStyle(region).direction === "rtl" ? -1 : 1;
      const from = region.scrollLeft;
      region.scrollLeft += event.deltaY * multiplier * direction;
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
  }, [ref]);

  return (
    <div
      {...props}
      ref={ref}
      role="region"
      aria-label={label}
      tabIndex={horizontal ? 0 : undefined}
      className={classes("metro-pan", className)}
      data-metro-pan=""
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (!horizontal || event.defaultPrevented || event.target !== event.currentTarget) return;
        const region = event.currentTarget;
        const direction = getComputedStyle(region).direction === "rtl" ? -1 : 1;
        const range = region.scrollWidth - region.clientWidth;
        const places: Record<string, number> = {
          ArrowLeft: region.scrollLeft - 60,
          ArrowRight: region.scrollLeft + 60,
          Home: 0,
          End: direction * range,
          PageUp: region.scrollLeft - direction * region.clientWidth,
          PageDown: region.scrollLeft + direction * region.clientWidth,
        };
        if (!Object.hasOwn(places, event.key)) return;
        const left = places[event.key];
        if (left === undefined) return;
        event.preventDefault();
        region.scrollLeft = left;
      }}
    >
      <div className="metro-pan-content">{children}</div>
    </div>
  );
}
