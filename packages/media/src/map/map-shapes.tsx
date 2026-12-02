import type { LayerSpecification } from "maplibre-gl";
import type { ReactElement } from "react";

import { useMapContext } from "./context.js";
import { areaFeature, lineFeature } from "./geo.js";
import type { GeoPoint } from "./geo.js";
import { layerSource, useGeoJsonLayers, useLayerId } from "./map-layers.js";
import type { ShapeData } from "./map-layers.js";

const EMPTY_SHAPE: ShapeData = { type: "FeatureCollection", features: [] };

export interface MapLineProps {
  /** Points along the line. */
  path: readonly GeoPoint[];
  /** Any CSS color or Metro token. The default is the theme’s contrasting accent. */
  color?: string;
  /** Stroke width in CSS pixels. The default is 4 (6 for routes). */
  width?: number;
  dashed?: boolean;
  /** Draw as a route: an accent line on a contrasting casing so it reads over any map. */
  route?: boolean;
  /** Describes the line for assistive technology (it is listed with the map's places). */
  label?: string;
  /** Source and layer id prefix; generated when left out. */
  id?: string;
}

/** A line on the map (a path, a trail or a route). Flat, square-capped Metro strokes in the accent color. */
export function MapLine({
  path,
  color = "var(--metro-accent-text)",
  width,
  dashed = false,
  route = false,
  label,
  id,
}: MapLineProps): ReactElement | null {
  const context = useMapContext("MapLine");
  const layerId = useLayerId(id);
  const stroke = width ?? (route ? 6 : 4);
  const lineColor = context.resolveColor(color);
  const casing = context.resolveColor("var(--metro-canvas)");
  const source = layerSource(layerId);
  const line: LayerSpecification = {
    id: `${layerId}-line`,
    type: "line",
    source,
    layout: { "line-cap": route ? "round" : "butt", "line-join": route ? "round" : "miter" },
    paint: { "line-color": lineColor, "line-width": stroke, ...(dashed ? { "line-dasharray": [2, 1.5] } : {}) },
  };
  const layers: LayerSpecification[] = route
    ? [
        {
          id: `${layerId}-casing`,
          type: "line",
          source,
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": casing, "line-width": stroke + 4 },
        },
        line,
      ]
    : [line];
  useGeoJsonLayers(context, layerId, path.length < 2 ? EMPTY_SHAPE : lineFeature(path), layers);
  return label && context.status !== "loading" ? (
    <ShapeLabel text={label} unavailable={context.status !== "ready"} />
  ) : null;
}

export interface MapAreaProps {
  /** The outline. Further rings cut holes. */
  path: readonly GeoPoint[];
  holes?: readonly (readonly GeoPoint[])[];
  /** Fill color (CSS color or Metro token). The default is the accent color at 25% opacity. */
  fill?: string;
  fillOpacity?: number;
  /** Outline color. The default is the theme’s contrasting accent. */
  stroke?: string;
  strokeWidth?: number;
  /** Describes the area for assistive technology (it is listed with the map's places). */
  label?: string;
  id?: string;
}

const NO_HOLES: readonly (readonly GeoPoint[])[] = [];

/** A filled region on the map (a district, a geofence, an accuracy area). */
export function MapArea({
  path,
  holes = NO_HOLES,
  fill = "var(--metro-accent)",
  fillOpacity = 0.25,
  stroke = "var(--metro-accent-text)",
  strokeWidth = 2,
  label,
  id,
}: MapAreaProps): ReactElement | null {
  const context = useMapContext("MapArea");
  const layerId = useLayerId(id);
  const fillColor = context.resolveColor(fill);
  const strokeColor = context.resolveColor(stroke);
  const source = layerSource(layerId);
  useGeoJsonLayers(context, layerId, areaFeature([path, ...holes]), [
    { id: `${layerId}-fill`, type: "fill", source, paint: { "fill-color": fillColor, "fill-opacity": fillOpacity } },
    { id: `${layerId}-outline`, type: "line", source, paint: { "line-color": strokeColor, "line-width": strokeWidth } },
  ]);
  return label && context.status !== "loading" ? (
    <ShapeLabel text={label} unavailable={context.status !== "ready"} />
  ) : null;
}

/** Names a shape for assistive technology. Without a drawn map it becomes an entry in the list of places. */
function ShapeLabel({ text, unavailable }: { text: string; unavailable: boolean }): ReactElement {
  return unavailable ? (
    <li className="metro-map-place metro-map-place-text">{text}</li>
  ) : (
    <span className="metro-visually-hidden">{text}</span>
  );
}
