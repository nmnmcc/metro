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
}

interface Location {
  readonly hash: string;
  readonly entry: Entry;
  readonly pop: boolean;
}

export interface Navigation {
  readonly route: Route;
  readonly key: string;
  readonly canGoBack: boolean;
  readonly navigate: (href: string, options?: { replace?: boolean }) => void;
  readonly back: () => void;
  readonly onClick: (event: ReactMouseEvent<HTMLElement>) => void;
}

export function parseRoute(hash: string): Route {
  const [name = "", first = "", second = ""] = hash.replace(/^#\/?/u, "").split("/").map(decodeURIComponent);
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
    case "album":
      if (first) return { name: "album", id: first, index: Math.max(0, Math.trunc(Number(second)) || 0) };
      break;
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
  return typeof entry.id === "number" && typeof entry.depth === "number" ? { id: entry.id, depth: entry.depth } : null;
}

function currentLocation(fallbackDepth: number, pop: boolean): Location {
  let entry = readEntry();
  if (!entry) {
    entry = { id: Date.now(), depth: fallbackDepth };
    const previous: unknown = window.history.state;
    window.history.replaceState({ ...(previous && typeof previous === "object" ? previous : {}), people: entry }, "");
  }
  return { hash: window.location.hash || "#/", entry, pop };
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
  const [location, setLocation] = useState(() => currentLocation(0, false));
  const current = useRef(location);
  const views = useRef(new Map<number, ViewSnapshot>());
  const first = useRef(true);
  const motion = useRef<AbortController | null>(null);

  useEffect(() => {
    const { history } = window;
    const restoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const changed = (): void => {
      const next = currentLocation(current.current.entry.depth + 1, true);
      if (next.hash === current.current.hash && next.entry.id === current.current.entry.id) return;
      if (pageRef.current) views.current.set(current.current.entry.id, readView(pageRef.current));
      current.current = next;
      setLocation(next);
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
    if (first.current) {
      first.current = false;
      return;
    }
    const page = pageRef.current;
    if (!page) return;
    const saved = location.pop ? views.current.get(location.entry.id) : undefined;
    if (saved) restoreView(page, saved);
    else {
      window.scrollTo(0, 0);
      page.querySelector<HTMLElement>("[data-metro-page-heading]")?.focus({ preventScroll: true });
    }
    motion.current?.abort();
    const controller = new AbortController();
    motion.current = controller;
    void enterPage(page.querySelectorAll(":scope > .metro-page-header, :scope > .metro-page-content"), {
      signal: controller.signal,
    });
  }, [location, pageRef]);

  const navigation = useMemo<Navigation>(() => {
    const navigate = (target: string, options: { replace?: boolean } = {}): void => {
      const from = current.current;
      if (target === from.hash && !options.replace) return;
      if (pageRef.current) views.current.set(from.entry.id, readView(pageRef.current));
      const entry = options.replace
        ? { id: Date.now(), depth: from.entry.depth }
        : { id: Math.max(Date.now(), from.entry.id + 1), depth: from.entry.depth + 1 };
      if (options.replace) window.history.replaceState({ people: entry }, "", target);
      else window.history.pushState({ people: entry }, "", target);
      const next = { hash: target, entry, pop: false };
      current.current = next;
      setLocation(next);
    };
    return {
      route: parseRoute(location.hash),
      key: `${location.hash}:${location.entry.id}`,
      canGoBack: location.entry.depth > 0,
      navigate,
      back: () => {
        if (current.current.entry.depth > 0) window.history.back();
        else navigate(href.home, { replace: true });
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
        if (!link || link.target) return;
        event.preventDefault();
        navigate(link.getAttribute("href") ?? href.home);
      },
    };
  }, [location, pageRef]);

  return <NavigationContext value={navigation}>{children}</NavigationContext>;
}
