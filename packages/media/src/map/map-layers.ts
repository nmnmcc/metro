import type { GeoJSONSource, LayerSpecification, Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useEffectEvent, useId, useRef } from "react";

import { useStableValue } from "../internal/hooks.js";
import type { MapContextValue } from "./context.js";
import type { AreaFeature, LineFeature } from "./geo.js";

/** GeoJSON that one shape component draws. */
export type ShapeData =
  | LineFeature
  | AreaFeature
  | { type: "FeatureCollection"; features: (LineFeature | AreaFeature)[] };

/** A stable source and layer id prefix for one component instance. */
export function useLayerId(given?: string): string {
  const generated = useId();
  return given ?? `metro${generated.replaceAll(/[^a-z0-9]/giu, "")}`;
}

/** The id of the GeoJSON source that `useGeoJsonLayers` adds for `id`. */
export function layerSource(id: string): string {
  return `${id}-source`;
}

/** Projects a DOM marker onto the copy of the world nearest the map's center. */
export function projectOverlayPoint(map: MapLibreMap, longitude: number, latitude: number): { x: number; y: number } {
  const turns = map.getRenderWorldCopies() ? Math.round((map.getCenter().lng - longitude) / 360) : 0;
  return map.project([longitude + turns * 360, latitude]);
}

/**
 * Keeps one GeoJSON source and its layers on the map. It adds them once the style is ready and again after every
 * style reload, updates the data in place, and removes them on unmount. Data and layers are compared by content, so
 * callers can pass new objects on every render.
 */
export function useGeoJsonLayers(
  context: MapContextValue,
  id: string,
  data: ShapeData,
  layers: readonly LayerSpecification[],
): void {
  const { map, styleVersion } = context;
  const source = layerSource(id);
  const stableData = useStableValue(data);
  const stableLayers = useStableValue(layers);
  const currentData = useEffectEvent((): ShapeData => stableData);
  const installed = useRef<{ source: GeoJSONSource; data: ShapeData } | null>(null);

  // Source and layers. They are created again when the style reloads or the look of the layers changes.
  useEffect(() => {
    if (!map || styleVersion < 0 || map.getSource(source) || stableLayers.some((layer) => map.getLayer(layer.id)))
      return;
    try {
      const initialData = currentData();
      map.addSource(source, { type: "geojson", data: initialData });
      const instance = map.getSource<GeoJSONSource>(source);
      if (instance) {
        installed.current = { source: instance, data: initialData };
        for (const layer of stableLayers) map.addLayer(layer);
      }
    } catch {
      // The style is reloading; `style.load` brings a new styleVersion and another pass.
    }
    return () => {
      const previous = installed.current;
      installed.current = null;
      if (!previous || map.getSource(source) !== previous.source) return;
      try {
        for (const layer of stableLayers) if (map.getLayer(layer.id)) map.removeLayer(layer.id);
        map.removeSource(source);
      } catch {
        // The map was removed or its style replaced; nothing is left to clean.
      }
    };
  }, [map, styleVersion, source, stableLayers]);

  // Data changes update the existing source.
  useEffect(() => {
    const current = installed.current;
    if (!current || current.data === stableData || map?.getSource(source) !== current.source) return;
    current.data = stableData;
    void current.source.setData(stableData);
  }, [map, source, stableData]);
}
