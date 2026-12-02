/** A position on Earth in degrees (WGS 84). */
export interface GeoPoint {
  latitude: number;
  longitude: number;
}

/** `[longitude, latitude]`, the GeoJSON coordinate order. */
export type Position = [number, number];

/** GeoJSON line feature (RFC 7946). */
export interface LineFeature {
  type: "Feature";
  properties: Record<string, never>;
  geometry: { type: "LineString"; coordinates: Position[] };
}

/** GeoJSON polygon feature (RFC 7946). */
export interface AreaFeature {
  type: "Feature";
  properties: Record<string, never>;
  geometry: { type: "Polygon"; coordinates: Position[][] };
}

/** GeoJSON order for a point. */
export function toPosition(point: GeoPoint): Position {
  return [point.longitude, point.latitude];
}

/** A point from anything with `lng`/`lat`. */
export function fromLngLat(value: { lng: number; lat: number }): GeoPoint {
  return { latitude: value.lat, longitude: value.lng };
}

/** Bearing in `[0, 360)` degrees, clockwise from north. */
export function normalizeBearing(degrees: number): number {
  const value = degrees % 360;
  const positive = value < 0 ? value + 360 : value;
  return Object.is(positive, -0) || positive === 360 ? 0 : positive;
}

/** Whether two points are the same within `epsilon` degrees, including across the antimeridian. */
export function samePoint(a: GeoPoint, b: GeoPoint, epsilon = 1e-9): boolean {
  return Math.abs(a.latitude - b.latitude) <= epsilon && sameAngle(a.longitude, b.longitude, epsilon);
}

/** Whether two angles are the same within `epsilon` degrees, across the 0/360 seam. */
export function sameAngle(a: number, b: number, epsilon = 1e-6): boolean {
  const difference = Math.abs(normalizeBearing(a) - normalizeBearing(b));
  return Math.min(difference, 360 - difference) <= epsilon;
}

const EARTH_RADIUS = 6_371_008.8;

/** A closed ring approximating a circle of `radius` meters around `center` (for accuracy circles). */
export function circleRing(center: GeoPoint, radius: number, steps = 64): Position[] {
  const latitude = (center.latitude * Math.PI) / 180;
  const longitude = (center.longitude * Math.PI) / 180;
  const angular = radius / EARTH_RADIUS;
  const ring: Position[] = [];
  for (let index = 0; index <= steps; index += 1) {
    const bearing = (2 * Math.PI * (index % steps)) / steps;
    const lat = Math.asin(
      Math.sin(latitude) * Math.cos(angular) + Math.cos(latitude) * Math.sin(angular) * Math.cos(bearing),
    );
    const lng =
      longitude +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angular) * Math.cos(latitude),
        Math.cos(angular) - Math.sin(latitude) * Math.sin(lat),
      );
    // Keep the small circle continuous across the antimeridian. The tile renderer wraps it as needed.
    ring.push([(lng * 180) / Math.PI, (lat * 180) / Math.PI]);
  }
  return ring;
}

/** Closes a ring by repeating its first position when needed (GeoJSON polygons need closed rings). */
export function closeRing(ring: readonly Position[]): Position[] {
  const first = ring[0];
  const last = ring.at(-1);
  if (!first || !last) return [];
  return first[0] === last[0] && first[1] === last[1] ? [...ring] : [...ring, first];
}

/** A GeoJSON line feature. */
export function lineFeature(path: readonly GeoPoint[]): LineFeature {
  return { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: path.map(toPosition) } };
}

/** A GeoJSON polygon feature from an outer ring and optional holes. */
export function areaFeature(rings: readonly (readonly GeoPoint[])[]): AreaFeature {
  const [outer, ...holes] = rings;
  const exterior = outer ? closeRing(outer.map(toPosition)) : [];
  return {
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates:
        exterior.length >= 4
          ? [exterior, ...holes.map((ring) => closeRing(ring.map(toPosition))).filter((ring) => ring.length >= 4)]
          : [],
    },
  };
}

/** Whether a screen point lies inside a box grown by `margin` on every side. */
export function insideBox(x: number, y: number, width: number, height: number, margin: number): boolean {
  return x >= -margin && y >= -margin && x <= width + margin && y <= height + margin;
}
