import { enterPage, readView, restoreView } from "@nmnmcc/metro";
import type { ViewSnapshot } from "@nmnmcc/metro";
import { createContext, use, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, ReactElement, ReactNode, RefObject } from "react";

export type Route =
  | { readonly name: "home" }
  | { readonly name: "contact"; readonly id: string }
  | { readonly name: "edit"; readonly id: string }
  | { readonly name: "new" }
  | { readonly name: "link"; readonly id: string }
  | { readonly name: "whats-new" }
  | { readonly name: "me" }
  | { readonly name: "search"; readonly query: string }
  | { readonly name: "album"; readonly id: string; readonly index: number };

interface Entry {
  readonly id: number;
  readonly depth: number;
  readonly previousHash?: string;
}

interface Location {
  readonly hash: string;
  readonly entry: Entry;
  readonly restoredView?: ViewSnapshot | undefined;
}

export interface Navigation {
  readonly route: Route;
  readonly key: string;
  readonly canGoBack: boolean;
  readonly restoredFocus: string | undefined;
  readonly navigate: (href: string, options?: { replace?: boolean }) => void;
  readonly back: () => void;
  readonly returnTo: (href: string) => void;
  readonly onClick: (event: ReactMouseEvent<HTMLElement>) => void;
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function parseRoute(hash: string): Route {
  const [name = "", first = "", second = ""] = hash.replace(/^#\/?/u, "").split("/").map(decodeSegment);
  switch (name) {
    case "contact":
      if (!first) break;
      if (second === "edit") return { name: "edit", id: first };
      if (second === "link") return { name: "link", id: first };
      return { name: "contact", id: first };
    case "new":
      return { name: "new" };
    case "whats-new":
      return { name: "whats-new" };
    case "me":
      return { name: "me" };
    case "search":
      return { name: "search", query: first };
    case "album": {
      const index = Number(second);
      if (first)
        return { name: "album", id: first, index: Number.isFinite(index) ? Math.max(0, Math.trunc(index)) : 0 };
      break;
    }
    default:
      break;
  }
  return { name: "home" };
}

export const href = {
  home: "#/",
  contact: (id: string) => `#/contact/${encodeURIComponent(id)}`,
  edit: (id: string) => `#/contact/${encodeURIComponent(id)}/edit`,
  link: (id: string) => `#/contact/${encodeURIComponent(id)}/link`,
  create: "#/new",
  whatsNew: "#/whats-new",
  me: "#/me",
  search: (query: string) => `#/search/${encodeURIComponent(query)}`,
  album: (id: string, index = 0) => `#/album/${encodeURIComponent(id)}/${index}`,
};

function readEntry(): Entry | null {
  const state: unknown = window.history.state;
  if (!state || typeof state !== "object" || !("people" in state)) return null;
  const entry = state.people;
  if (!entry || typeof entry !== "object" || !("id" in entry) || !("depth" in entry)) return null;
  if (typeof entry.id !== "number" || typeof entry.depth !== "number") return null;
  const result = { id: entry.id, depth: entry.depth };
  return "previousHash" in entry && typeof entry.previousHash === "string"
    ? { ...result, previousHash: entry.previousHash }
    : result;
}

function currentLocation(fallbackDepth: number): Location {
  let entry = readEntry();
  if (!entry) {
    entry = { id: Date.now(), depth: fallbackDepth };
    const previous: unknown = window.history.state;
    window.history.replaceState({ ...(previous && typeof previous === "object" ? previous : {}), people: entry }, "");
  }
  return { hash: window.location.hash || "#/", entry };
}

const NavigationContext = createContext<Navigation | null>(null);

export function useNavigation(): Navigation {
  const navigation = use(NavigationContext);
  if (!navigation) throw new Error("People pages need the navigation provider.");
  return navigation;
}

export function NavigationProvider({
  pageRef,
  children,
}: {
  pageRef: RefObject<HTMLElement | null>;
  children: ReactNode;
}): ReactElement {
  const [location, setLocation] = useState(() => currentLocation(0));
  const current = useRef(location);
  const views = useRef(new Map<number, ViewSnapshot>());
  const lastHandled = useRef(location);
  const saved = location.restoredView;

  useEffect(() => {
    const { history } = window;
    const restoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const changed = (): void => {
      const next = currentLocation(current.current.entry.depth + 1);
      if (next.hash === current.current.hash && next.entry.id === current.current.entry.id) return;
      if (pageRef.current) views.current.set(current.current.entry.id, readView(pageRef.current));
      const restored = { ...next, restoredView: views.current.get(next.entry.id) };
      current.current = restored;
      setLocation(restored);
    };
    window.addEventListener("popstate", changed);
    window.addEventListener("hashchange", changed);
    return () => {
      history.scrollRestoration = restoration;
      window.removeEventListener("popstate", changed);
      window.removeEventListener("hashchange", changed);
    };
  }, [pageRef]);

  useLayoutEffect(() => {
    if (lastHandled.current === location) return;
    lastHandled.current = location;
    const page = pageRef.current;
    if (!page) return;
    restoreView(page, saved);
    const controller = new AbortController();
    void enterPage(page.querySelectorAll(":scope > .metro-page-header, :scope > .metro-page-content"), {
      signal: controller.signal,
    });
    return () => controller.abort();
  }, [location, pageRef, saved]);

  const navigation = useMemo<Navigation>(() => {
    const navigate = (target: string, options: { replace?: boolean } = {}): void => {
      const from = current.current;
      if (target === from.hash) return;
      if (pageRef.current && !options.replace) views.current.set(from.entry.id, readView(pageRef.current));
      const entry = options.replace
        ? { ...from.entry, id: Math.max(Date.now(), from.entry.id + 1) }
        : {
            id: Math.max(Date.now(), from.entry.id + 1),
            depth: from.entry.depth + 1,
            previousHash: from.hash,
          };
      if (options.replace) window.history.replaceState({ people: entry }, "", target);
      else window.history.pushState({ people: entry }, "", target);
      const next = { hash: target, entry };
      current.current = next;
      setLocation(next);
    };
    return {
      route: parseRoute(location.hash),
      key: `${location.hash}:${location.entry.id}`,
      canGoBack: location.entry.depth > 0,
      restoredFocus: saved?.focus ?? undefined,
      navigate,
      back: () => {
        if (current.current.entry.depth > 0) window.history.back();
        else navigate(href.home, { replace: true });
      },
      returnTo: (target) => {
        const { depth, previousHash } = current.current.entry;
        if (depth > 0 && previousHash === target) window.history.back();
        else navigate(target, { replace: true });
      },
      onClick: (event) => {
        if (
          event.button !== 0 ||
          event.defaultPrevented ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey
        )
          return;
        const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href^='#/']") : null;
        if (!link || link.target || link.hasAttribute("download")) return;
        event.preventDefault();
        navigate(link.getAttribute("href") ?? href.home);
      },
    };
  }, [location, pageRef, saved]);

  return <NavigationContext value={navigation}>{children}</NavigationContext>;
}
