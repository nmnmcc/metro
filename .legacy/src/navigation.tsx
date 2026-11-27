import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, MouseEventHandler, ReactElement, ReactNode, RefObject } from "react";
import { Button, Icon, Text, classes } from "./foundation.js";

type Axis = "horizontal" | "vertical";

interface ViewSnapshot {
  readonly axis: Axis;
  readonly left: number;
  readonly top: number;
  readonly anchor: string | null;
  readonly focus: string | null;
}

function activePan(root: HTMLElement): HTMLElement | null {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-metro-pan]"))
    .find((element) => element.clientWidth > 0 && getComputedStyle(element).overflowX === "auto") ?? null;
}

function visibleAnchor(root: ParentNode, viewport: DOMRect, axis: Axis): HTMLElement | undefined {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-metro-anchor]")).find((element) => {
    const bounds = element.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return false;
    return axis === "horizontal"
      ? bounds.right > viewport.left && bounds.left < viewport.right
      : bounds.bottom > viewport.top && bounds.top < viewport.bottom;
  });
}

function byMarker(root: ParentNode, name: "anchor" | "focus", value: string | null): HTMLElement | null {
  return value === null ? null : root.querySelector<HTMLElement>(`[data-metro-${name}="${CSS.escape(value)}"]`);
}

function readView(root: HTMLElement): ViewSnapshot {
  const pan = activePan(root);
  const axis = pan ? "horizontal" : "vertical";
  const viewport = pan?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
  const active = root.contains(document.activeElement) ? document.activeElement : null;
  const marked = active?.closest<HTMLElement>("[data-metro-anchor]");
  const anchor = marked?.getAttribute("data-metro-anchor")
    ?? visibleAnchor(pan ?? root, viewport, axis)?.getAttribute("data-metro-anchor") ?? null;
  return {
    axis, left: pan?.scrollLeft ?? window.scrollX, top: window.scrollY, anchor,
    focus: active?.getAttribute("data-metro-focus") ?? (active?.id || null),
  };
}

function focusFirst(root: HTMLElement | null): void {
  if (!root) return;
  const target = root.matches("a,button,input,[tabindex]") ? root : root.querySelector<HTMLElement>("a,button,input,[tabindex]");
  if (target && !target.matches(":disabled") && !target.closest("[hidden],[inert]")) target.focus({ preventScroll: true });
}

function savedView(key: string): ViewSnapshot | undefined {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return undefined;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || !("axis" in value) || !("left" in value) || !("top" in value) || !("anchor" in value) || !("focus" in value)) return undefined;
    const { axis, left, top, anchor, focus } = value;
    if ((axis !== "horizontal" && axis !== "vertical") || typeof left !== "number" || !Number.isFinite(left) || typeof top !== "number" || !Number.isFinite(top)) return undefined;
    return { axis, left, top, anchor: typeof anchor === "string" ? anchor : null, focus: typeof focus === "string" ? focus : null };
  } catch {
    return undefined;
  }
}

function restoreView(root: HTMLElement, snapshot: ViewSnapshot | undefined): void {
  const pan = activePan(root);
  const axis = pan ? "horizontal" : "vertical";
  const anchor = byMarker(root, "anchor", snapshot?.anchor ?? null);

  if (snapshot && snapshot.axis !== axis && anchor) {
    anchor.scrollIntoView({ block: "nearest", inline: "start" });
    if (axis === "vertical") anchor.scrollIntoView({ block: "start", inline: "nearest" });
  } else {
    if (pan) pan.scrollLeft = snapshot?.left ?? 0;
    window.scrollTo(pan ? 0 : snapshot?.left ?? 0, snapshot?.top ?? 0);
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

interface HistoryEntry {
  key: string;
  depth: number;
}

function readEntry(state: unknown, scope: string): HistoryEntry | undefined {
  if (!state || typeof state !== "object" || !(scope in state)) return undefined;
  const value: unknown = Reflect.get(state, scope);
  if (!value || typeof value !== "object" || !("key" in value) || !("depth" in value)) return undefined;
  if (typeof value.key !== "string" || typeof value.depth !== "number" || !Number.isSafeInteger(value.depth) || value.depth < 0) return undefined;
  return { key: value.key, depth: value.depth };
}

function makeEntry(depth: number): HistoryEntry {
  return { key: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, depth };
}

export interface MetroHistoryOptions<Route extends string> {
  scope: string;
  initialRoute: Route;
  readRoute: (location: Location) => Route;
  href: (route: Route) => string;
  viewRef: RefObject<HTMLElement | null>;
}

export interface MetroHistory<Route extends string> {
  route: Route;
  entryKey: string;
  canGoBack: boolean;
  back: () => void;
  navigate: (route: Route) => void;
  link: (route: Route) => { href: string; onClick: MouseEventHandler<HTMLAnchorElement> };
}

export function useMetroHistory<Route extends string>({
  scope, initialRoute, readRoute, href, viewRef,
}: MetroHistoryOptions<Route>): MetroHistory<Route> {
  const [current, setCurrent] = useState(() => {
    if (typeof window === "undefined") return { route: initialRoute, entry: makeEntry(0) };
    return { route: readRoute(window.location), entry: readEntry(window.history.state, scope) ?? makeEntry(0) };
  });
  const currentEntry = useRef(current.entry);
  const views = useRef(new Map<string, ViewSnapshot>());
  const restore = useRef(false);
  const initialized = useRef(false);

  function capture(): void {
    if (!viewRef.current) return;
    const { key } = currentEntry.current;
    const snapshot = readView(viewRef.current);
    views.current.set(key, snapshot);
    try {
      sessionStorage.setItem(`metro-view:${scope}:${key}`, JSON.stringify(snapshot));
    } catch {
      // The active document can still restore its history from memory.
    }
  }

  useEffect(() => {
    const hostHistory = window.history;
    const previous = hostHistory.scrollRestoration;
    hostHistory.scrollRestoration = "manual";
    const register = (entry: HistoryEntry): void => {
      const state: unknown = hostHistory.state;
      hostHistory.replaceState({ ...(state && typeof state === "object" ? state : {}), [scope]: entry }, "");
    };
    if (!readEntry(hostHistory.state, scope)) register(currentEntry.current);

    const pop = (event: PopStateEvent): void => {
      capture();
      const entry = readEntry(event.state, scope) ?? makeEntry(0);
      if (!readEntry(event.state, scope)) register(entry);
      currentEntry.current = entry;
      restore.current = true;
      setCurrent({ route: readRoute(window.location), entry });
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("pagehide", capture);
    return () => {
      hostHistory.scrollRestoration = previous;
      window.removeEventListener("popstate", pop);
      window.removeEventListener("pagehide", capture);
    };
  }, [readRoute, scope, viewRef]);

  useLayoutEffect(() => {
    const root = viewRef.current;
    if (!root || (initialized.current && !restore.current)) return;
    const { key } = current.entry;
    const snapshot = views.current.get(key) ?? savedView(`metro-view:${scope}:${key}`);
    if (snapshot || restore.current) restoreView(root, snapshot);
    initialized.current = true;
    restore.current = false;
  }, [current.entry, scope, viewRef]);

  function navigate(route: Route): void {
    if (route === current.route) return;
    capture();
    const entry = makeEntry(currentEntry.current.depth + 1);
    window.history.pushState({ [scope]: entry }, "", href(route));
    currentEntry.current = entry;
    restore.current = true;
    setCurrent({ route, entry });
  }

  return {
    route: current.route,
    entryKey: current.entry.key,
    canGoBack: current.entry.depth > 0,
    back: () => {
      if (currentEntry.current.depth > 0) window.history.back();
    },
    navigate,
    link: (route) => ({
      href: href(route),
      onClick: (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        if (event.currentTarget.target && event.currentTarget.target !== "_self") return;
        event.preventDefault();
        navigate(route);
      },
    }),
  };
}

export interface PanRegionProps extends ComponentPropsWithRef<"div"> {
  label: string;
  scrollRef?: RefObject<HTMLDivElement | null>;
}

export function PanRegion({ label, children, className, scrollRef, onKeyDown, ...props }: PanRegionProps): ReactElement {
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
      savedAnchor.current = active?.closest("[data-metro-anchor]")?.getAttribute("data-metro-anchor")
        ?? visibleAnchor(region, rect, axis ? "horizontal" : "vertical")
          ?.getAttribute("data-metro-anchor") ?? savedAnchor.current;
    };

    const layout = (): void => {
      const next = getComputedStyle(region).overflowX === "auto";
      if (axis === next) return;
      axis = next;
      setHorizontal(next);
      byMarker(region, "anchor", savedAnchor.current)?.scrollIntoView({ block: "nearest", inline: "start" });
    };

    const wheel = (event: WheelEvent): void => {
      if (!axis || event.ctrlKey || event.altKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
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
    <div {...props} ref={ref} role="region" aria-label={label} tabIndex={horizontal ? 0 : undefined}
      className={classes("metro-pan", className)} data-metro-pan="" onKeyDown={(event) => {
        onKeyDown?.(event);
        if (!horizontal || event.defaultPrevented || event.target !== event.currentTarget) return;
        const region = event.currentTarget;
        const direction = getComputedStyle(region).direction === "rtl" ? -1 : 1;
        const range = region.scrollWidth - region.clientWidth;
        const places: Record<string, number> = {
          ArrowLeft: region.scrollLeft - 60, ArrowRight: region.scrollLeft + 60,
          Home: 0, End: direction * range,
          PageUp: region.scrollLeft - direction * region.clientWidth,
          PageDown: region.scrollLeft + direction * region.clientWidth,
        };
        if (!Object.hasOwn(places, event.key)) return;
        const left = places[event.key];
        if (left === undefined) return;
        event.preventDefault();
        region.scrollLeft = left;
      }}>
      <div className="metro-pan-content">{children}</div>
    </div>
  );
}

interface HubSectionProps extends ComponentPropsWithRef<"section"> {
  label: ReactNode;
  headingAction?: ReactNode;
  viewAll?: ReactNode;
}

export function HubSection({ label, headingAction, viewAll, className, children, ...props }: HubSectionProps): ReactElement {
  return (
    <section {...props} className={classes("metro-hub-section", className)}>
      <header className="metro-section-header">
        <Text as="h2" roleStyle="section-title">{headingAction ?? label}</Text>
        {viewAll}
      </header>
      {children}
    </section>
  );
}

export interface ZoomGroup {
  id: string;
  label: ReactNode;
  summary?: ReactNode;
}

export interface SemanticZoomProps {
  label: string;
  showOverviewLabel: string;
  showItemsLabel: string;
  groups: readonly ZoomGroup[];
  children: ReactNode;
  axis?: "vertical" | "responsive";
}

export function SemanticZoom({ label, showOverviewLabel, showItemsLabel, groups, children, axis = "vertical" }: SemanticZoomProps): ReactElement {
  const [overview, setOverview] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const itemView = useRef<HTMLDivElement>(null);
  const groupView = useRef<HTMLDivElement>(null);
  const wasToggled = useRef(false);
  const switchControl = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (!wasToggled.current) return;
    const view = overview ? groupView.current : itemView.current;
    const target = view ? byMarker(view, "anchor", selected) : null;
    if (target) {
      target.scrollIntoView({ block: "nearest", inline: "start" });
      focusFirst(target);
    } else {
      switchControl.current?.focus({ preventScroll: true });
    }
  }, [overview, selected]);

  return (
    <div className={classes("metro-semantic", axis === "responsive" && "metro-semantic--responsive")}>
      <Button ref={switchControl} className="metro-overview-toggle" variant="quiet" aria-pressed={overview} onClick={() => {
        wasToggled.current = true;
        if (!overview && itemView.current) {
          const pan = activePan(itemView.current);
          const viewport = pan?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
          const anchor = visibleAnchor(itemView.current, viewport, pan ? "horizontal" : "vertical");
          setSelected(anchor?.getAttribute("data-metro-anchor") ?? groups[0]?.id ?? null);
        }
        setOverview(!overview);
      }}><Icon name="grid" />{overview ? showItemsLabel : showOverviewLabel}</Button>
      <div className="metro-semantic-stage">
        <div ref={itemView} hidden={overview} inert={overview} className="metro-semantic-view">{children}</div>
        <div ref={groupView} hidden={!overview} inert={!overview} className="metro-semantic-view">
          <PanRegion label={label}>
            <div className="metro-overview-grid">
              {groups.map((group) => (
                <Button key={group.id} data-metro-anchor={group.id} className="metro-overview-group" onClick={() => {
                  wasToggled.current = true;
                  setSelected(group.id);
                  setOverview(false);
                }}><Text roleStyle="item-title">{group.label}</Text>{group.summary}</Button>
              ))}
            </div>
          </PanRegion>
        </div>
      </div>
    </div>
  );
}
