import type { MouseEventHandler, RefObject } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ViewSnapshot } from "../internal/view.js";
import { readView, restoreView, savedView } from "../internal/view.js";

interface HistoryEntry {
  key: string;
  depth: number;
}

function readEntry(state: unknown, scope: string): HistoryEntry | undefined {
  if (!state || typeof state !== "object" || !(scope in state)) return undefined;
  const value: unknown = Reflect.get(state, scope);
  if (!value || typeof value !== "object" || !("key" in value) || !("depth" in value)) return undefined;
  if (
    typeof value.key !== "string" ||
    typeof value.depth !== "number" ||
    !Number.isSafeInteger(value.depth) ||
    value.depth < 0
  )
    return undefined;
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
  scope,
  initialRoute,
  readRoute,
  href,
  viewRef,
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

  // biome-ignore lint/correctness/useExhaustiveDependencies: `capture` reads refs plus `scope`/`viewRef`, which are already listed.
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
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          event.shiftKey
        )
          return;
        if (event.currentTarget.target && event.currentTarget.target !== "_self") return;
        event.preventDefault();
        navigate(route);
      },
    }),
  };
}
