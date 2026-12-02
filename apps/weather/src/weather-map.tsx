import { useId, useMemo } from "react";
import type { CSSProperties, ReactElement, ReactNode } from "react";

import { cities } from "./cities.js";
import type { City } from "./cities.js";
import { isWet, observe } from "./forecast.js";
import type { Observation } from "./forecast.js";
import { landPath, seaPath } from "./land.js";
import type { MapLayer } from "./routes.js";
import type { Unit } from "./units.js";

export type Bounds = readonly [west: number, south: number, east: number, north: number];

export const worldBounds: Bounds = [-180, -58, 180, 80];

/** Box around a city for its local maps. */
export function boundsAround(city: City, span = 34): Bounds {
  const height = span / 2;
  return [city.lon - span / 2, city.lat - height / 2, city.lon + span / 2, city.lat + height / 2];
}

/** Position inside the map box, in percent. */
export function place(bounds: Bounds, lon: number, lat: number): { left: string; top: string } {
  const [west, south, east, north] = bounds;
  return {
    left: `${((lon - west) / (east - west)) * 100}%`,
    top: `${((north - lat) / (north - south)) * 100}%`,
  };
}

export function inside(bounds: Bounds, city: City): boolean {
  const [west, south, east, north] = bounds;
  return city.lon >= west && city.lon <= east && city.lat >= south && city.lat <= north;
}

const heatThresholds = [-15, -5, 5, 13, 21, 29] as const;

function heatBand(celsius: number): number {
  const index = heatThresholds.findIndex((threshold) => celsius < threshold);
  return index === -1 ? heatThresholds.length : index;
}

/** The temperature intervals used by the map, in the selected unit. */
export function TemperatureLegend({ unit }: { unit: Unit }): ReactElement {
  const thresholds = heatThresholds.map((celsius) =>
    unit === "F" ? String((celsius * 18 + 320) / 10) : String(celsius),
  );
  const labels = [
    `<${thresholds[0]}°`,
    ...thresholds.slice(1).map((upper, index) => `${thresholds[index]}–${upper}°`),
    `≥${thresholds.at(-1)}°`,
  ];
  return (
    <ul
      className="wx-heat-legend metro-theme--dark"
      aria-label={`Temperature scale in degrees ${unit === "F" ? "Fahrenheit" : "Celsius"}`}
    >
      {labels.map((label, band) => (
        <li key={label}>
          <span className={`wx-heat-swatch wx-heat-bg-${band}`} aria-hidden="true" />
          <span>{label}</span>
        </li>
      ))}
    </ul>
  );
}

interface Sample {
  readonly city: City;
  readonly observation: Observation;
}

function samples(now: number): Sample[] {
  return cities.map((city) => ({ city, observation: observe(city, now) }));
}

function weightAt(sample: Sample, lon: number, lat: number): number {
  const distance = Math.abs(lon - sample.city.lon) % 360;
  const dx = Math.min(distance, 360 - distance) * Math.cos((lat * Math.PI) / 180);
  const dy = lat - sample.city.lat;
  return 1 / (dx * dx + dy * dy + 6);
}

function temperatureAt(all: readonly Sample[], lon: number, lat: number): number {
  let total = (28 - 0.55 * Math.abs(lat)) / 500;
  let weights = 1 / 500;
  for (const sample of all) {
    const weight = weightAt(sample, lon, lat) ** 1.4;
    total += sample.observation.temperature * weight;
    weights += weight;
  }
  return total / weights;
}

function wetnessAt(all: readonly Sample[], lon: number, lat: number): number {
  let total = 0.1 / 300;
  let weights = 1 / 300;
  for (const sample of all) {
    const weight = weightAt(sample, lon, lat) ** 1.6;
    total += (sample.observation.precipitation / 100) * weight;
    weights += weight;
  }
  return total / weights;
}

function cloudAt(all: readonly Sample[], lon: number, lat: number): number {
  const order = ["clear", "mostly-sunny", "partly-cloudy", "mostly-cloudy", "cloudy"];
  let total = 0.4 / 300;
  let weights = 1 / 300;
  for (const sample of all) {
    const weight = weightAt(sample, lon, lat) ** 1.6;
    const index = order.indexOf(sample.observation.condition);
    const cloud = index < 0 ? 1 : index / 4;
    total += cloud * weight;
    weights += weight;
  }
  return total / weights;
}

function grain(x: number, y: number): number {
  const value = Math.sin(x * 12.9898 + y * 78.233) * 43_758.5453;
  return value - Math.floor(value);
}

interface Cell {
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly className: string;
  readonly opacity?: number;
}

function cells(layer: MapLayer, bounds: Bounds, now: number, frame: number): Cell[] {
  const [west, south, east, north] = bounds;
  const step = Math.max(0.75, (east - west) / 56);
  const all = samples(now);
  const result: Cell[] = [];
  const drift = frame * step * 0.6;
  for (let lon = west - step; lon <= east + step; lon += step) {
    for (let lat = south - step; lat <= north + step; lat += step) {
      const key = `${lon.toFixed(2)}:${lat.toFixed(2)}`;
      const gx = Math.round(lon / step);
      const gy = Math.round(lat / step);
      if (layer === "temperature") {
        result.push({
          key,
          x: lon,
          y: -lat,
          size: step * 1.6,
          className: `wx-heat-${heatBand(temperatureAt(all, lon, lat))}`,
        });
        continue;
      }
      if (layer === "radar" || layer === "precipitation") {
        const wet = wetnessAt(all, lon - drift, lat);
        const chance = wet * (0.55 + grain(gx - frame, gy) * 0.9);
        if (chance < (layer === "radar" ? 0.5 : 0.42)) continue;
        const cold = temperatureAt(all, lon, lat) < 0.5;
        const level = cold ? "snow" : chance > 0.95 ? "heavy" : chance > 0.72 ? "moderate" : "light";
        result.push({
          key,
          x: lon,
          y: -lat,
          size: step * (layer === "radar" ? 1.1 : 1.7),
          className: `wx-rain-${level}`,
        });
        continue;
      }
      const cloud = cloudAt(all, lon - drift * 0.5, lat) * (0.6 + grain(gx, gy - frame) * 0.8);
      if (cloud < 0.38) continue;
      result.push({ key, x: lon, y: -lat, size: step * 1.9, className: "wx-cloud", opacity: Math.min(0.95, cloud) });
    }
  }
  return result;
}

export interface WeatherMapProps {
  readonly layer: MapLayer;
  readonly bounds: Bounds;
  readonly now: number;
  /** Animation frame (radar loops move weather from west to east). */
  readonly frame?: number;
  readonly className?: string;
  /** HTML overlays positioned with `place()`: markers, labels. */
  readonly children?: ReactNode;
  /** Text alternative for the map image. */
  readonly label: string;
}

/** A stylized weather map: coastlines drawn for this app with a generated weather layer on top. */
export function WeatherMap({
  layer,
  bounds,
  now,
  frame = 0,
  className,
  children,
  label,
}: WeatherMapProps): ReactElement {
  const id = useId().replaceAll(":", "");
  const [west, south, east, north] = bounds;
  const width = east - west;
  const height = north - south;
  const layerCells = useMemo(() => cells(layer, bounds, now, frame), [layer, bounds, now, frame]);
  const blur = Math.max(0.5, width / 70);
  const clipped = layer === "temperature";
  const style = { aspectRatio: `${width} / ${height}`, "--wx-ratio": String(width / height) } as CSSProperties;
  return (
    <div className={`wx-map metro-theme--dark wx-map--${layer}${className ? ` ${className}` : ""}`} style={style}>
      <svg
        className="wx-map-art"
        viewBox={`${west} ${-north} ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={label}
      >
        <defs>
          <clipPath id={`${id}-land`}>
            <path d={landPath} />
          </clipPath>
          <filter id={`${id}-soft`} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation={blur} />
          </filter>
        </defs>
        <rect className="wx-map-sea" x={west} y={-north} width={width} height={height} />
        <path className="wx-map-land" d={landPath} />
        <path className="wx-map-sea" d={seaPath} />
        <g filter={`url(#${id}-soft)`} clipPath={clipped ? `url(#${id}-land)` : undefined} className="wx-map-layer">
          {layerCells.map((cell) => (
            <rect
              key={cell.key}
              className={cell.className}
              x={cell.x - cell.size / 2}
              y={cell.y - cell.size / 2}
              width={cell.size}
              height={cell.size}
              {...(cell.opacity === undefined ? {} : { opacity: cell.opacity })}
            />
          ))}
        </g>
        {clipped && <path className="wx-map-sea" d={seaPath} />}
        <path className="wx-map-coast" d={landPath} vectorEffect="non-scaling-stroke" />
      </svg>
      {children}
    </div>
  );
}

/** Whether a place is wet right now, for marker styling. */
export function wetNow(observation: Observation): boolean {
  return isWet(observation.condition);
}
