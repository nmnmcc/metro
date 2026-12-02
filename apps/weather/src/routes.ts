import { useCallback, useSyncExternalStore } from "react";

import { cityById, regionById } from "./cities.js";
import type { RegionId } from "./cities.js";

export type MapLayer = "temperature" | "radar" | "precipitation" | "satellite" | "clouds";

export const mapLayers: readonly { id: MapLayer; name: string }[] = [
  { id: "temperature", name: "Temperature" },
  { id: "radar", name: "Doppler Radar" },
  { id: "precipitation", name: "Precipitation" },
  { id: "satellite", name: "Satellite" },
  { id: "clouds", name: "Cloud Cover" },
];

export type Route =
  | { readonly name: "home" }
  | { readonly name: "place"; readonly id: string }
  | { readonly name: "places" }
  | { readonly name: "world"; readonly region?: RegionId }
  | { readonly name: "maps"; readonly id: string; readonly layer: MapLayer }
  | { readonly name: "history"; readonly id: string };

function isLayer(value: string | undefined): value is MapLayer {
  return mapLayers.some((layer) => layer.id === value);
}

export function parseRoute(hash: string): Route {
  let parts: string[];
  try {
    parts = hash.replace(/^#\/?/u, "").split("/").map(decodeURIComponent);
  } catch {
    return { name: "home" };
  }
  const [name, first, second] = parts;
  switch (name ?? "") {
    case "place":
      return first && cityById(first) ? { name: "place", id: first } : { name: "home" };
    case "places":
      return { name: "places" };
    case "world": {
      const region = first ? regionById(first) : undefined;
      return region ? { name: "world", region: region.id } : { name: "world" };
    }
    case "maps":
      return first && cityById(first)
        ? { name: "maps", id: first, layer: isLayer(second) ? second : "temperature" }
        : { name: "home" };
    case "history":
      return first && cityById(first) ? { name: "history", id: first } : { name: "home" };
    default:
      return { name: "home" };
  }
}

export function routeHref(route: Route): string {
  switch (route.name) {
    case "home":
      return "#/";
    case "place":
      return `#/place/${route.id}`;
    case "places":
      return "#/places";
    case "world":
      return route.region ? `#/world/${route.region}` : "#/world";
    case "maps":
      return `#/maps/${route.id}/${route.layer}`;
    case "history":
      return `#/history/${route.id}`;
  }
}

/** The top-level page a route belongs to; these are peers in the navigation bar and have no Back. */
export function section(route: Route): "home" | "places" | "world" {
  if (route.name === "places") return "places";
  if (route.name === "world") return "world";
  return "home";
}

/** Where Back goes when the page was opened directly, with no history entry to return to. */
export function parentOf(route: Route): Route | null {
  switch (route.name) {
    case "home":
    case "places":
      return null;
    case "world":
      return route.region ? { name: "world" } : null;
    case "place":
      return { name: "places" };
    case "maps":
    case "history":
      return { name: "place", id: route.id };
  }
}

interface HistoryState {
  readonly weatherDepth?: number;
  readonly weatherEntry?: string;
}

let entrySequence = 0;

function entry(): string | undefined {
  const state: unknown = history.state;
  if (typeof state !== "object" || state === null || !("weatherEntry" in state)) return undefined;
  return typeof state.weatherEntry === "string" ? state.weatherEntry : undefined;
}

function depth(): number {
  const state: unknown = history.state;
  if (typeof state !== "object" || state === null || !("weatherDepth" in state)) return 0;
  return typeof state.weatherDepth === "number" ? state.weatherDepth : 0;
}

interface RouteLocation {
  readonly route: Route;
  readonly key: string;
}

const serverLocation: RouteLocation = { route: { name: "home" }, key: "" };
let cachedHash: string | null = null;
let cachedEntry: string | undefined;
let cachedLocation = serverLocation;

function snapshot(): RouteLocation {
  const hash = location.hash;
  const currentEntry = entry();
  if (hash === cachedHash && currentEntry === cachedEntry) return cachedLocation;
  const route = parseRoute(hash);
  const view = route.name === "maps" ? `#/maps/${route.id}` : routeHref(route);
  cachedHash = hash;
  cachedEntry = currentEntry;
  cachedLocation = { route, key: `${currentEntry ?? "initial"}:${view}` };
  return cachedLocation;
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  window.addEventListener("hashchange", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
    window.removeEventListener("hashchange", listener);
  };
}

export function useRoute(onLeave: (key: string) => void): RouteLocation {
  const listen = useCallback(
    (notify: () => void) => {
      let previous = snapshot();
      return subscribe(() => {
        const next = snapshot();
        if (next === previous) return;
        if (next.key !== previous.key) onLeave(previous.key);
        previous = next;
        notify();
      });
    },
    [onLeave],
  );
  return useSyncExternalStore(listen, snapshot, () => serverLocation);
}

export function navigate(route: Route, { replace = false }: { replace?: boolean } = {}): void {
  const href = routeHref(route);
  if (href === (location.hash || "#/")) return;
  const weatherEntry = replace ? (entry() ?? "initial") : `${performance.timeOrigin}-${++entrySequence}`;
  if (replace) history.replaceState({ weatherDepth: depth(), weatherEntry } satisfies HistoryState, "", href);
  else history.pushState({ weatherDepth: depth() + 1, weatherEntry } satisfies HistoryState, "", href);
  for (const listener of listeners) listener();
}

/** Whether Back has an in-app history entry or a parent page to go to. */
export function canGoBack(route: Route): boolean {
  return parentOf(route) !== null;
}

export function goBack(route: Route): void {
  if (depth() > 0) {
    history.back();
    return;
  }
  const parent = parentOf(route);
  if (parent) navigate(parent, { replace: true });
}
