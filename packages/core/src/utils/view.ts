/** The main scroll axis of a view: a page that pans sideways, or one that scrolls down. */
export type Axis = "horizontal" | "vertical";

/** A saved place in a view, restored when the user comes back to it. */
export interface ViewSnapshot {
  /** The scroll axis when the view was saved. */
  readonly axis: Axis;
  /** Horizontal scroll position of the panning area, or of the window. */
  readonly left: number;
  /** Vertical scroll position of the window. */
  readonly top: number;
  /** `data-metro-anchor` of the content in view, used when the axis changes between saving and restoring. */
  readonly anchor: string | null;
  /** `data-metro-focus` or `id` of the focused element. */
  readonly focus: string | null;
}

const focusable = "a[href], button, input, select, textarea, summary, [tabindex]";

/** The visible area marked `data-metro-pan` that currently scrolls sideways, if any. */
export function activePan(root: HTMLElement): HTMLElement | null {
  return (
    Array.from(root.querySelectorAll<HTMLElement>("[data-metro-pan]")).find(
      (element) => element.clientWidth > 0 && getComputedStyle(element).overflowX === "auto",
    ) ?? null
  );
}

/** The first `data-metro-anchor` element that is at least partly inside `viewport` along `axis`. */
export function visibleAnchor(root: ParentNode, viewport: DOMRect, axis: Axis): HTMLElement | undefined {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-metro-anchor]")).find((element) => {
    const bounds = element.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return false;
    return axis === "horizontal"
      ? bounds.right > viewport.left && bounds.left < viewport.right
      : bounds.bottom > viewport.top && bounds.top < viewport.bottom;
  });
}

/** Finds the element whose `data-metro-anchor` or `data-metro-focus` equals `value`. */
export function byMarker(root: ParentNode, name: "anchor" | "focus", value: string | null): HTMLElement | null {
  return value === null ? null : root.querySelector<HTMLElement>(`[data-metro-${name}="${CSS.escape(value)}"]`);
}

/** Records the scroll position, content anchor, and focus of a view. */
export function readView(root: HTMLElement): ViewSnapshot {
  const pan = activePan(root);
  const axis = pan ? "horizontal" : "vertical";
  const viewport = pan?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
  const active = root.contains(document.activeElement) ? document.activeElement : null;
  const marked = active?.closest<HTMLElement>("[data-metro-anchor]");
  const anchor =
    marked?.dataset["metroAnchor"] ?? visibleAnchor(pan ?? root, viewport, axis)?.dataset["metroAnchor"] ?? null;
  return {
    axis,
    left: pan?.scrollLeft ?? window.scrollX,
    top: window.scrollY,
    anchor,
    focus:
      (active instanceof HTMLElement ? active.dataset["metroFocus"] : undefined) ??
      (active && active.id !== "" ? active.id : null),
  };
}

/** Focuses `root`, or the first element inside it that can take focus, without scrolling. */
export function focusFirst(root: HTMLElement | null): void {
  if (!root) return;
  const target = root.matches(focusable) ? root : root.querySelector<HTMLElement>(focusable);
  if (target && !target.matches(":disabled") && !target.closest("[hidden],[inert]"))
    target.focus({ preventScroll: true });
}

/** Reads a snapshot saved in `sessionStorage` under `key`. Returns `undefined` when it is missing or invalid. */
export function savedView(key: string): ViewSnapshot | undefined {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return undefined;
    const value: unknown = JSON.parse(raw);
    if (
      !value ||
      typeof value !== "object" ||
      !("axis" in value) ||
      !("left" in value) ||
      !("top" in value) ||
      !("anchor" in value) ||
      !("focus" in value)
    )
      return undefined;
    const { axis, left, top, anchor, focus } = value;
    if (
      (axis !== "horizontal" && axis !== "vertical") ||
      typeof left !== "number" ||
      !Number.isFinite(left) ||
      typeof top !== "number" ||
      !Number.isFinite(top)
    )
      return undefined;
    return {
      axis,
      left,
      top,
      anchor: typeof anchor === "string" ? anchor : null,
      focus: typeof focus === "string" ? focus : null,
    };
  } catch {
    return undefined;
  }
}

/**
 * Returns a view to a snapshot: the scroll position on the same axis, or the content anchor when the axis changed.
 * Then focuses the saved element, or the anchor or page heading when the saved element is gone.
 */
export function restoreView(root: HTMLElement, snapshot: ViewSnapshot | undefined): void {
  const pan = activePan(root);
  const axis = pan ? "horizontal" : "vertical";
  const anchor = byMarker(root, "anchor", snapshot?.anchor ?? null);

  if (snapshot && snapshot.axis !== axis && anchor) {
    anchor.scrollIntoView({ block: "nearest", inline: "start" });
    if (axis === "vertical") anchor.scrollIntoView({ block: "start", inline: "nearest" });
  } else {
    if (pan) pan.scrollLeft = snapshot?.left ?? 0;
    window.scrollTo(pan ? 0 : (snapshot?.left ?? 0), snapshot?.top ?? 0);
  }

  const focus = snapshot?.focus ?? null;
  const identified = focus ? document.getElementById(focus) : null;
  const target = byMarker(root, "focus", focus) ?? (root.contains(identified) ? identified : null);
  if (target && !target.closest("[hidden],[inert]") && !target.matches(":disabled")) {
    target.focus({ preventScroll: true });
  } else {
    focusFirst(anchor ?? root.querySelector<HTMLElement>("[data-metro-page-heading]"));
  }
}
