import type { ReactElement } from "react";
import { useMapContext } from "./context.js";
import { areaFeature, lineFeature } from "./geo.js";
import type { GeoPoint } from "./geo.js";
import { useGeoJsonLayers, useLayerId } from "./map-layers.js";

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
  const data = lineFeature(path);
  useGeoJsonLayers(
    context,
    layerId,
    data,
    (source) => [
      ...(route
        ? [
            {
              id: `${layerId}-casing`,
              type: "line" as const,
              source,
              layout: { "line-cap": "round" as const, "line-join": "round" as const },
              paint: { "line-color": casing, "line-width": stroke + 4 },
            },
          ]
        : []),
      {
        id: `${layerId}-line`,
        type: "line" as const,
        source,
        layout: {
          "line-cap": route ? ("round" as const) : ("butt" as const),
          "line-join": route ? ("round" as const) : ("miter" as const),
        },
        paint: { "line-color": lineColor, "line-width": stroke, ...(dashed ? { "line-dasharray": [2, 1.5] } : {}) },
      },
    ],
    JSON.stringify(data.geometry.coordinates),
    JSON.stringify([lineColor, casing, stroke, dashed, route]),
  );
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

/** A filled region on the map (a district, a geofence, an accuracy area). */
export function MapArea({
  path,
  holes = [],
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
  const data = areaFeature([path, ...holes]);
  useGeoJsonLayers(
    context,
    layerId,
    data,
    (source) => [
      { id: `${layerId}-fill`, type: "fill", source, paint: { "fill-color": fillColor, "fill-opacity": fillOpacity } },
      {
        id: `${layerId}-outline`,
        type: "line",
        source,
        paint: { "line-color": strokeColor, "line-width": strokeWidth },
      },
    ],
    JSON.stringify(data.geometry.coordinates),
    JSON.stringify([fillColor, fillOpacity, strokeColor, strokeWidth]),
  );
  return label && context.status !== "loading" ? (
    <ShapeLabel text={label} unavailable={context.status !== "ready"} />
  ) : null;
}

function ShapeLabel({ text, unavailable }: { text: string; unavailable: boolean }): ReactElement {
  return (
    <span
      role={unavailable ? "listitem" : undefined}
      className={unavailable ? "metro-map-place-text" : "metro-visually-hidden"}
    >
      {text}
    </span>
  );
}
