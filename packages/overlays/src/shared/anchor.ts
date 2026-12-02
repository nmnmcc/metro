import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

/** An element an overlay is positioned against, or a ref to one. */
export type OverlayAnchor = Element | RefObject<Element | null> | null;

/** Resolves an element or a ref to the element. */
export function anchorElement(anchor: OverlayAnchor | undefined): Element | null {
  if (!anchor) return null;
  return anchor instanceof Element ? anchor : anchor.current;
}

interface AnchorNames {
  inline: string;
  priority: string;
  authored: string[];
  overlays: Set<string>;
}

const anchorNames = new WeakMap<Element, AnchorNames>();

/** Adds `name` to the element's `anchor-name` list and returns a function that removes it again. */
export function addAnchorName(element: Element, name: string): () => void {
  if (!(element instanceof HTMLElement || element instanceof SVGElement)) return () => {};
  let entry = anchorNames.get(element);
  if (!entry) {
    const inline = element.style.getPropertyValue("anchor-name");
    const current = inline || getComputedStyle(element).getPropertyValue("anchor-name");
    entry = {
      inline,
      priority: element.style.getPropertyPriority("anchor-name"),
      authored: current && current !== "none" ? current.split(/\s*,\s*/u) : [],
      overlays: new Set(),
    };
  }
  if (entry.authored.includes(name) || entry.overlays.has(name)) return () => {};
  const { authored, overlays, inline, priority } = entry;
  const apply = (): void => element.style.setProperty("anchor-name", [...authored, ...overlays].join(", "), priority);
  overlays.add(name);
  anchorNames.set(element, entry);
  apply();
  return () => {
    if (!overlays.delete(name)) return;
    if (overlays.size > 0) {
      apply();
      return;
    }
    anchorNames.delete(element);
    if (inline) element.style.setProperty("anchor-name", inline, priority);
    else element.style.removeProperty("anchor-name");
  };
}

/**
 * Names `anchor` as the CSS anchor `name`, so `position-anchor: name` places the overlay against it. A ref is read
 * again while the overlay is open. Its last name stays after closing so the exit motion keeps its place.
 */
export function useAnchor(anchor: OverlayAnchor | undefined, name: string, open: boolean): void {
  const applied = useRef<{ element: Element; name: string; remove: () => void } | null>(null);
  useLayoutEffect(() => {
    if (!open && applied.current) return;
    const element = anchorElement(anchor);
    if (applied.current?.element === element && applied.current.name === name) return;
    applied.current?.remove();
    applied.current = element ? { element, name, remove: addAnchorName(element, name) } : null;
  });
  useLayoutEffect(
    () => () => {
      applied.current?.remove();
      applied.current = null;
    },
    [],
  );
}
