import { useEvent } from "@nmnmcc/metro-core";
import { useEffect } from "react";
import type { RefObject } from "react";

import { edgeAt, isEdgeSwipe } from "./edge.js";
import type { Point, ShellEdge } from "./edge.js";
import { isShellShortcut } from "./keys.js";
import type { ShellShortcutKey } from "./keys.js";

function viewportBox(): { left: number; top: number; width: number; height: number } {
  const viewport = window.visualViewport;
  return {
    left: viewport?.offsetLeft ?? 0,
    top: viewport?.offsetTop ?? 0,
    width: viewport?.width ?? window.innerWidth,
    height: viewport?.height ?? window.innerHeight,
  };
}

/** Inward travel after which a pan the browser took over still counts as an edge swipe. */
const PAN_SLOP = 8;

/**
 * Use Pointer Events to detect an inward edge swipe with a finger or pen. A mouse uses a right click, a corner, or
 * a key shortcut. The swipe takes effect after it moves 45 px inward, mainly across the edge. If the browser takes
 * over to pan and sends `pointercancel`, accept a swipe that has already moved far enough from the reserved edge
 * area.
 */
export function useEdgeSwipe(
  edges: readonly ShellEdge[],
  onSwipe: (edge: ShellEdge) => void,
  { enabled = true, dir, onStart }: { enabled?: boolean; dir: "ltr" | "rtl"; onStart?: () => void },
): void {
  const handler = useEvent(onSwipe);
  const started = useEvent(() => onStart?.());
  const key = edges.join(" ");
  useEffect(() => {
    if (!enabled) return;
    const list = key.split(" ").filter(isShellEdge);
    let start: { point: Point; last: Point; edge: ShellEdge; id: number } | undefined;
    const commit = (): void => {
      const edge = start?.edge;
      start = undefined;
      if (edge) handler(edge);
    };
    const down = (event: PointerEvent): void => {
      start = undefined;
      if (event.pointerType === "mouse" || !event.isPrimary) return;
      const point = { x: event.clientX, y: event.clientY };
      const edge = edgeAt(point, list, viewportBox(), dir);
      if (!edge) return;
      start = { point, last: point, edge, id: event.pointerId };
      started();
    };
    const move = (event: PointerEvent): void => {
      if (!start || event.pointerId !== start.id) return;
      start.last = { x: event.clientX, y: event.clientY };
      if (isEdgeSwipe(start.point, start.last, start.edge, dir)) commit();
    };
    const up = (event: PointerEvent): void => {
      if (!start || event.pointerId !== start.id) return;
      if (isEdgeSwipe(start.point, { x: event.clientX, y: event.clientY }, start.edge, dir)) commit();
      start = undefined;
    };
    const cancel = (event: PointerEvent): void => {
      if (!start || event.pointerId !== start.id) return;
      if (isEdgeSwipe(start.point, start.last, start.edge, dir, PAN_SLOP)) commit();
      start = undefined;
    };
    const options = { capture: true, passive: true } as const;
    document.addEventListener("pointerdown", down, options);
    document.addEventListener("pointermove", move, options);
    document.addEventListener("pointerup", up, options);
    document.addEventListener("pointercancel", cancel, options);
    return () => {
      document.removeEventListener("pointerdown", down, options);
      document.removeEventListener("pointermove", move, options);
      document.removeEventListener("pointerup", up, options);
      document.removeEventListener("pointercancel", cancel, options);
    };
  }, [key, enabled, dir, handler, started]);
}

/**
 * Closes a surface on light dismiss: a pointer press outside it (and outside `keep`, such as its trigger or
 * popups it owns), or Escape while focus is in it, on its trigger or on the page body. Presses inside other
 * dialogs, menus and popovers do not count: those surfaces sit above the canvas. `escapeKeep` may narrow `keep`
 * for Escape. `escapeOutside` also accepts Escape with focus on the canvas.
 */
export function useLightDismiss(
  surface: RefObject<HTMLElement | null>,
  {
    open,
    onDismiss,
    outside = true,
    keep = "",
    escapeKeep = keep,
    escapeOutside = false,
  }: {
    open: boolean;
    onDismiss: (reason: "outside" | "escape") => void;
    outside?: boolean;
    keep?: string;
    escapeKeep?: string;
    escapeOutside?: boolean;
  },
): void {
  const handler = useEvent(onDismiss);
  useEffect(() => {
    if (!open) return;
    const overlays = "dialog, [role='dialog'], [role='alertdialog'], [role='menu'], [popover]";
    const ignore = keep ? `${keep}, ${overlays}` : overlays;
    const down = (event: PointerEvent): void => {
      const target = event.target;
      if (!(target instanceof Element) || surface.current?.contains(target)) return;
      if (target.closest(ignore)) return;
      handler("outside");
    };
    const key = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const active = document.activeElement;
      const overlay = active?.closest(overlays);
      if (escapeOutside && overlay && overlay !== surface.current && !overlay.contains(surface.current)) return;
      const inside = active && surface.current?.contains(active);
      const neutral = !active || active === document.body || (escapeKeep !== "" && active.closest(escapeKeep));
      const canvas = escapeOutside && active && !active.closest(ignore);
      if (!inside && !neutral && !canvas) return;
      event.preventDefault();
      handler("escape");
    };
    if (outside) document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("keydown", key);
    };
  }, [open, outside, keep, escapeKeep, escapeOutside, surface, handler]);
}

// A single shell shortcut may notify several app bars in the same document.
const handledShortcuts = new WeakSet<KeyboardEvent>();

/** Calls `onShortcut` for the shell shortcut with `key`: Win+`key`, or Control+Shift+`key` on Apple platforms. */
export function useShellShortcut(
  key: ShellShortcutKey,
  onShortcut: (event: KeyboardEvent) => void,
  enabled = true,
): void {
  const handler = useEvent(onShortcut);
  useEffect(() => {
    if (!enabled) return;
    const down = (event: KeyboardEvent): void => {
      if (event.repeat || event.isComposing) return;
      if ((event.defaultPrevented && !handledShortcuts.has(event)) || !isShellShortcut(event, key)) return;
      handledShortcuts.add(event);
      event.preventDefault();
      handler(event);
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [key, enabled, handler]);
}

/** `true` in development builds (Vite); used for Metro rule warnings. */
export function isDevelopment(): boolean {
  try {
    return import.meta.env.DEV;
  } catch {
    return false;
  }
}

function isShellEdge(value: string): value is ShellEdge {
  return value === "top" || value === "bottom" || value === "start" || value === "end";
}
