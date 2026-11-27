import { useEffect, useId } from "react";
import type { GeoJSONSource, LayerSpecification } from "maplibre-gl";
import type { MapContextValue } from "./context.js";
import type { AreaFeature, LineFeature } from "./geo.js";

/** A stable source/layer id prefix for one component instance. */
export function useLayerId(given: string | undefined): string {
  const generated = useId();
  return given ?? `metro${generated.replace(/[^a-zA-Z0-9]/g, "")}`;
}

/**
 * Keeps one GeoJSON source and its layers on the map: adds them once the style is ready (and again after every
 * style reload), updates the data in place, and removes them on unmount.
 */
export function useGeoJsonLayers(
  context: MapContextValue,
  id: string,
  data: LineFeature | AreaFeature | { type: "FeatureCollection"; features: (LineFeature | AreaFeature)[] },
  layers: (source: string) => LayerSpecification[],
  dataKey: string,
  layerKey: string,
): void {
  const { map, styleVersion } = context;
  const source = `${id}-source`;

  // Source and layers (re-created when the style reloads or the layer look changes).
  // biome-ignore lint/correctness/useExhaustiveDependencies: keys stand for the data and layer specifications.
  useEffect(() => {
    if (!map || styleVersion < 0) return;
    const specifications = layers(source);
    try {
      if (!map.getSource(source)) map.addSource(source, { type: "geojson", data });
      for (const layer of specifications) {
        if (map.getLayer(layer.id)) map.removeLayer(layer.id);
        map.addLayer(layer);
      }
    } catch {
      // The style is reloading; `style.load` brings a new styleVersion and another pass.
      return;
    }
    return () => {
      try {
        for (const layer of specifications) if (map.getLayer(layer.id)) map.removeLayer(layer.id);
        if (map.getSource(source)) map.removeSource(source);
      } catch {
        // The map was removed or its style replaced; nothing is left to clean.
      }
    };
  }, [map, styleVersion, source, layerKey]);

  // Data changes update the existing source.
  // biome-ignore lint/correctness/useExhaustiveDependencies: dataKey stands for the data.
  useEffect(() => {
    if (!map || styleVersion < 0) return;
    const existing = map.getSource<GeoJSONSource>(source);
    existing?.setData(data);
  }, [map, styleVersion, source, dataKey]);
}
