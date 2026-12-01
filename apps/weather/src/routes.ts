import { useSyncExternalStore } from "react";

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
  const [name, first, second] = hash.replace(/^#\/?/u, "").split("/").map(decodeURIComponent);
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
}

function depth(): number {
  const state: unknown = history.state;
  if (typeof state !== "object" || state === null || !("weatherDepth" in state)) return 0;
  return typeof state.weatherDepth === "number" ? state.weatherDepth : 0;
}

// `null` until the first read, so an empty hash is parsed once and then cached like any other.
let cachedHash: string | null = null;
let cachedRoute: Route = { name: "home" };

function snapshot(): Route {
  if (location.hash !== cachedHash) {
    cachedHash = location.hash;
    cachedRoute = parseRoute(location.hash);
  }
  return cachedRoute;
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

const serverRoute: Route = { name: "home" };

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, snapshot, () => serverRoute);
}

export function navigate(route: Route, { replace = false }: { replace?: boolean } = {}): void {
  const href = routeHref(route);
  if (href === (location.hash || "#/")) return;
  if (replace) history.replaceState({ weatherDepth: depth() } satisfies HistoryState, "", href);
  else history.pushState({ weatherDepth: depth() + 1 } satisfies HistoryState, "", href);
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
