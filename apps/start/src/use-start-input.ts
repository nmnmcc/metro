import { useCharms } from "@nmnmcc/metro";
import { useEffect, useRef } from "react";
import type { RefObject } from "react";

import { enterTiles } from "./motion.js";

const typing = (event: KeyboardEvent): boolean =>
  event.key.length === 1 &&
  event.key !== " " &&
  !event.isComposing &&
  !event.ctrlKey &&
  !event.metaKey &&
  !event.altKey;

const editable = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"));

/**
 * Start's own input: the mouse wheel pans the groups sideways, the background pattern moves at a quarter of the
 * speed (parallax), and typing anywhere on Start opens Search with what was typed. Tiles fly in when Start first
 * shows.
 */
export function useStartInput(canvas: RefObject<HTMLElement | null>, pattern: RefObject<HTMLElement | null>): void {
  const charms = useCharms();
  // Letters typed before the Search box takes focus join the query.
  const typed = useRef("");
  useEffect(() => {
    const root = canvas.current;
    if (root) enterTiles(root);
  }, [canvas]);
  useEffect(() => {
    const root = canvas.current;
    if (!root) return;
    const scroller = (): HTMLElement | null => root.querySelector<HTMLElement>(".metro-start-groups");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const wheel = (event: WheelEvent): void => {
      const groups = scroller();
      if (!groups || event.ctrlKey || groups.scrollWidth <= groups.clientWidth) return;
      if (groups.scrollHeight > groups.clientHeight) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      const rtl = getComputedStyle(groups).direction === "rtl";
      const increment =
        event.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? groups.clientWidth
          : event.deltaMode === WheelEvent.DOM_DELTA_LINE
            ? 40
            : 1;
      const step = event.deltaY * increment;
      groups.scrollBy({ left: rtl ? -step : step, behavior: "instant" });
    };
    const scroll = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const groups = scroller();
        const layer = pattern.current;
        if (groups && layer) layer.style.transform = motion.matches ? "" : `translateX(${-groups.scrollLeft * 0.25}px)`;
      });
    };
    const keydown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || !typing(event) || editable(event.target)) return;
      if (charms.open || (charms.pane !== null && charms.pane !== "search")) return;
      const onStart = event.target === document.body || (event.target instanceof Node && root.contains(event.target));
      if (!onStart || root.closest("[inert], [data-hidden]")) return;
      event.preventDefault();
      typed.current = charms.pane === "search" ? `${typed.current}${event.key}` : event.key;
      charms.search(typed.current);
    };
    root.addEventListener("wheel", wheel, { passive: false });
    root.addEventListener("scroll", scroll, { capture: true, passive: true });
    motion.addEventListener("change", scroll);
    addEventListener("keydown", keydown);
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("wheel", wheel);
      root.removeEventListener("scroll", scroll, { capture: true });
      motion.removeEventListener("change", scroll);
      removeEventListener("keydown", keydown);
    };
  }, [canvas, pattern, charms]);
}
