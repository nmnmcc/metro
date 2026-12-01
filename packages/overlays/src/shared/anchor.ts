import { useEffect, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

/** An element an overlay is positioned against, or a ref to one. */
export type OverlayAnchor = Element | RefObject<Element | null> | null;

/** Resolves an element or a ref to the element. */
export function anchorElement(anchor: OverlayAnchor | undefined): Element | null {
  if (!anchor) return null;
  return anchor instanceof Element ? anchor : anchor.current;
}

/** Adds `name` to the element's `anchor-name` list and returns a function that removes it again. */
export function addAnchorName(element: Element, name: string): () => void {
  if (!(element instanceof HTMLElement || element instanceof SVGElement)) return () => {};
  const inline = element.style.getPropertyValue("anchor-name");
  const current = inline || getComputedStyle(element).getPropertyValue("anchor-name");
  const names = current && current !== "none" ? current.split(",").map((part) => part.trim()) : [];
  if (names.includes(name)) return () => {};
  element.style.setProperty("anchor-name", [...names, name].join(", "));
  return () => {
    if (inline) element.style.setProperty("anchor-name", inline);
    else element.style.removeProperty("anchor-name");
  };
}

/**
 * Names `anchor` as the CSS anchor `name`, so `position-anchor: name` places the overlay against it. A ref is read
 * again each time the overlay opens. The name stays after closing so the exit motion keeps its place.
 */
export function useAnchor(anchor: OverlayAnchor | undefined, name: string, open: boolean): void {
  const applied = useRef<{ element: Element; remove: () => void } | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const element = anchorElement(anchor);
    if (applied.current?.element === element) return;
    applied.current?.remove();
    applied.current = element ? { element, remove: addAnchorName(element, name) } : null;
  }, [anchor, name, open]);
  useEffect(
    () => () => {
      applied.current?.remove();
      applied.current = null;
    },
    [],
  );
}
