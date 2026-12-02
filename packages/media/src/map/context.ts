import type { Map as MapLibreMap } from "maplibre-gl";
import { createContext, useContext } from "react";
import type { Context } from "react";

import type { MapCamera } from "./map.js";

/** `loading`: the engine is loading. `ready`: drawing. `unsupported`: no WebGL 2. `error`: the engine or style failed. */
export type MapStatus = "loading" | "ready" | "unsupported" | "error";

/** Text used by the map; pass translations through `labels`. */
export interface MapLabels {
  map: string;
  zoomIn: string;
  zoomOut: string;
  resetRotation: string;
  myLocation: string;
  yourLocation: string;
  keyboardHelp: string;
  loading: string;
  unavailableTitle: string;
  unsupportedMessage: string;
  errorMessage: string;
  retry: string;
  places: string;
  locationDenied: string;
  locationUnavailable: string;
  locationInsecure: string;
  /** Status while waiting for the device to report a position. */
  locationLocating?: string;
}

export const defaultMapLabels: Required<MapLabels> = {
  map: "Map",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  resetRotation: "Reset rotation to north",
  myLocation: "Show my location",
  yourLocation: "Your location",
  keyboardHelp: "Arrow keys pan the map. Plus and minus zoom. Shift with arrow keys rotates and tilts.",
  loading: "Loading map",
  unavailableTitle: "The map can't be shown",
  unsupportedMessage:
    "This browser can't draw maps because graphics acceleration (WebGL 2) is turned off or unavailable.",
  errorMessage: "The map couldn't load. Check your connection and try again.",
  retry: "Try again",
  places: "Places on this map",
  locationDenied: "Location access is off. Allow it in your browser's settings for this site to see where you are.",
  locationUnavailable: "Your location isn't available right now.",
  locationInsecure: "Your location needs a secure (HTTPS) connection.",
  locationLocating: "Finding your location",
};

export interface MapContextValue {
  flyTo: (target: MapCamera) => void;
  /** The engine instance, once it is ready. */
  readonly map: MapLibreMap | null;
  readonly status: MapStatus;
  /** Increments each time a style finishes loading, so sources and layers are added again; `-1` while a style loads. */
  readonly styleVersion: number;
  /** Element that holds extra map controls (the location button). */
  readonly controls: HTMLElement | null;
  /** Resolves a CSS color (including `var(--metro-…)` tokens) to a value the engine can draw. */
  readonly resolveColor: (value: string) => string;
  readonly labels: MapLabels;
}

export const MapContext: Context<MapContextValue | null> = createContext<MapContextValue | null>(null);

/** The enclosing map; throws outside a `Map`. */
export function useMapContext(component: string): MapContextValue {
  const value = useContext(MapContext);
  if (!value) throw new Error(`${component} must be rendered inside a Map.`);
  return value;
}
