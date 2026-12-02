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
    Array.from(root.querySelectorAll<HTMLElement>("[data-metro-pan]")).find((element) => {
      if (element.clientWidth === 0) return false;
      const overflow = element.ownerDocument.defaultView?.getComputedStyle(element).overflowX;
      return overflow === "auto" || overflow === "scroll";
    }) ?? null
  );
}

/** The first `data-metro-anchor` element that is at least partly inside `viewport` along `axis`. */
export function visibleAnchor(root: ParentNode, viewport: DOMRect, axis: Axis): HTMLElement | undefined {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-metro-anchor]")).find((element) =>
    inViewport(element, viewport, axis),
  );
}

function inViewport(element: Element, viewport: DOMRect, axis?: Axis): boolean {
  const bounds = element.getBoundingClientRect();
  return (
    bounds.width > 0 &&
    bounds.height > 0 &&
    (axis === "vertical" || (viewport.width > 0 && bounds.right > viewport.left && bounds.left < viewport.right)) &&
    (axis === "horizontal" || (viewport.height > 0 && bounds.bottom > viewport.top && bounds.top < viewport.bottom))
  );
}

function viewportOf(root: HTMLElement, pan: HTMLElement | null): DOMRect {
  const view = root.ownerDocument.defaultView;
  const width = view?.innerWidth ?? 0;
  const height = view?.innerHeight ?? 0;
  if (!pan) return new DOMRect(0, 0, width, height);
  const bounds = pan.getBoundingClientRect();
  const left = Math.max(0, bounds.left);
  const top = Math.max(0, bounds.top);
  return new DOMRect(
    left,
    top,
    Math.max(0, Math.min(width, bounds.right) - left),
    Math.max(0, Math.min(height, bounds.bottom) - top),
  );
}

/** Finds the element whose `data-metro-anchor` or `data-metro-focus` equals `value`. */
export function byMarker(root: ParentNode, name: "anchor" | "focus", value: string | null): HTMLElement | null {
  return value === null ? null : root.querySelector<HTMLElement>(`[data-metro-${name}="${CSS.escape(value)}"]`);
}

/** Records the scroll position, content anchor, and focus of a view. */
export function readView(root: HTMLElement): ViewSnapshot {
  const owner = root.ownerDocument;
  const view = owner.defaultView;
  const pan = activePan(root);
  const axis = pan ? "horizontal" : "vertical";
  const area = pan ?? root;
  const viewport = viewportOf(root, pan);
  const active = root.contains(owner.activeElement) ? owner.activeElement : null;
  const marked = active && inViewport(active, viewport) ? active.closest<HTMLElement>("[data-metro-anchor]") : null;
  const anchor =
    (marked && area.contains(marked) ? marked.dataset["metroAnchor"] : undefined) ??
    visibleAnchor(area, viewport, axis)?.dataset["metroAnchor"] ??
    null;
  return {
    axis,
    left: pan?.scrollLeft ?? view?.scrollX ?? 0,
    top: view?.scrollY ?? 0,
    anchor,
    focus:
      (view && active instanceof view.HTMLElement ? active.dataset["metroFocus"] : undefined) ??
      (active && active.id !== "" ? active.id : null),
  };
}

/** Focuses `root`, or the first element inside it that can take focus, without scrolling. */
export function focusFirst(root: HTMLElement | null): void {
  tryFocusFirst(root);
}

function focusTarget(target: HTMLElement | null, temporaryTabIndex = false): boolean {
  if (!target || target.matches(":disabled") || target.closest("[hidden],[inert],[aria-hidden='true']")) return false;
  if (temporaryTabIndex && !target.matches(focusable)) {
    target.tabIndex = -1;
    const clear = (): void => {
      if (target.getAttribute("tabindex") === "-1") target.removeAttribute("tabindex");
    };
    target.focus({ preventScroll: true });
    if (target.matches(":focus")) {
      target.addEventListener("blur", clear, { once: true });
      return true;
    }
    clear();
    return false;
  }
  target.focus({ preventScroll: true });
  return target.matches(":focus");
}

/** Focuses a page heading or destination without scrolling, using a temporary tab index when needed. */
export function focusViewTarget(target: HTMLElement | null): boolean {
  return focusTarget(target, true);
}

function tryFocusFirst(root: HTMLElement | null): boolean {
  if (!root) return false;
  if (root.matches(focusable) && focusTarget(root)) return true;
  for (const candidate of root.querySelectorAll<HTMLElement>(focusable)) {
    if (focusTarget(candidate)) return true;
  }
  return false;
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
 * Then focuses the saved element, or the anchor or page heading if the saved element is no longer in view after
 * an axis change.
 */
export function restoreView(root: HTMLElement, snapshot: ViewSnapshot | undefined): void {
  const view = root.ownerDocument.defaultView;
  const pan = activePan(root);
  const axis = pan ? "horizontal" : "vertical";
  const anchor = byMarker(root, "anchor", snapshot?.anchor ?? null);
  const crossAxisAnchor = snapshot && snapshot.axis !== axis ? anchor : null;

  if (crossAxisAnchor) {
    crossAxisAnchor.scrollIntoView(
      axis === "horizontal"
        ? { block: "nearest", inline: "start", behavior: "instant" }
        : { block: "start", inline: "nearest", behavior: "instant" },
    );
  } else {
    pan?.scrollTo({ left: snapshot?.left ?? 0, behavior: "instant" });
    view?.scrollTo({ left: pan ? 0 : (snapshot?.left ?? 0), top: snapshot?.top ?? 0, behavior: "instant" });
  }

  const focus = snapshot?.focus ?? null;
  const identified = focus
    ? root.id === focus
      ? root
      : root.querySelector<HTMLElement>(`[id="${CSS.escape(focus)}"]`)
    : null;
  const target = byMarker(root, "focus", focus) ?? identified;
  if (
    target &&
    (!crossAxisAnchor || inViewport(target, viewportOf(root, pan?.contains(target) ? pan : null))) &&
    focusViewTarget(target)
  )
    return;
  if (tryFocusFirst(anchor) || focusViewTarget(crossAxisAnchor)) return;
  for (const heading of root.querySelectorAll<HTMLElement>("[data-metro-page-heading]")) {
    if (focusViewTarget(heading)) return;
  }
}
