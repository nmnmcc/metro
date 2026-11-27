export type Axis = "horizontal" | "vertical";

export interface ViewSnapshot {
  readonly axis: Axis;
  readonly left: number;
  readonly top: number;
  readonly anchor: string | null;
  readonly focus: string | null;
}

export function activePan(root: HTMLElement): HTMLElement | null {
  return (
    Array.from(root.querySelectorAll<HTMLElement>("[data-metro-pan]")).find(
      (element) => element.clientWidth > 0 && getComputedStyle(element).overflowX === "auto",
    ) ?? null
  );
}

export function visibleAnchor(root: ParentNode, viewport: DOMRect, axis: Axis): HTMLElement | undefined {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-metro-anchor]")).find((element) => {
    const bounds = element.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return false;
    return axis === "horizontal"
      ? bounds.right > viewport.left && bounds.left < viewport.right
      : bounds.bottom > viewport.top && bounds.top < viewport.bottom;
  });
}

export function byMarker(root: ParentNode, name: "anchor" | "focus", value: string | null): HTMLElement | null {
  return value === null ? null : root.querySelector<HTMLElement>(`[data-metro-${name}="${CSS.escape(value)}"]`);
}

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
      (active?.id === "" ? null : (active?.id ?? null)),
  };
}

export function focusFirst(root: HTMLElement | null): void {
  if (!root) return;
  const target = root.matches("a,button,input,[tabindex]")
    ? root
    : root.querySelector<HTMLElement>("a,button,input,[tabindex]");
  if (target && !target.matches(":disabled") && !target.closest("[hidden],[inert]"))
    target.focus({ preventScroll: true });
}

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
