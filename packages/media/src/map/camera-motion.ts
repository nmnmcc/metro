import { animatePosition } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import type { Map as MapLibreMap } from "maplibre-gl";

import { fromLngLat, normalizeBearing } from "./geo.js";
import type { MapCamera } from "./map.js";

interface CameraMotion {
  readonly playback: MotionPlayback;
  readonly target: MapCamera;
}

const cameraMotion = new WeakMap<MapLibreMap, CameraMotion>();

export function stopCameraMotion(map: MapLibreMap): void {
  cameraMotion.get(map)?.playback.cancel();
  cameraMotion.delete(map);
}

export function cameraDestination(map: MapLibreMap): Required<MapCamera> {
  const target = cameraMotion.get(map)?.target;
  return {
    center: target?.center ?? fromLngLat(map.getCenter()),
    zoom: target?.zoom ?? map.getZoom(),
    bearing: target?.bearing ?? map.getBearing(),
    pitch: target?.pitch ?? map.getPitch(),
  };
}

export function clampZoom(map: MapLibreMap, zoom: number): number {
  return Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(true), zoom));
}

export function clampPitch(map: MapLibreMap, pitch: number): number {
  return Math.min(map.getMaxPitch(), Math.max(map.getMinPitch(), pitch));
}

/** Retargets the camera from the position already visible on the map. */
export function moveCamera(map: MapLibreMap, update: MapCamera, duration: number, onSettled?: () => void): void {
  // Each command updates the axes it owns. For example, panning should not interrupt the requested zoom.
  const target = { ...cameraMotion.get(map)?.target, ...update };
  if (target.zoom !== undefined) target.zoom = clampZoom(map, target.zoom);
  if (target.pitch !== undefined) target.pitch = clampPitch(map, target.pitch);
  stopCameraMotion(map);
  map.stop();
  const center = map.getCenter();
  const fromZoom = map.getZoom();
  const fromBearing = map.getBearing();
  const fromPitch = map.getPitch();
  const deltaLongitude = target.center ? normalizeBearing(target.center.longitude - center.lng + 180) - 180 : 0;
  const deltaLatitude = target.center ? target.center.latitude - center.lat : 0;
  const deltaBearing = target.bearing === undefined ? 0 : normalizeBearing(target.bearing - fromBearing + 180) - 180;
  const playback = animatePosition(
    0,
    1,
    (progress) => {
      map.jumpTo(
        {
          ...(target.center
            ? { center: [center.lng + deltaLongitude * progress, center.lat + deltaLatitude * progress] }
            : {}),
          ...(target.zoom === undefined ? {} : { zoom: fromZoom + (target.zoom - fromZoom) * progress }),
          ...(target.bearing === undefined ? {} : { bearing: fromBearing + deltaBearing * progress }),
          ...(target.pitch === undefined ? {} : { pitch: fromPitch + (target.pitch - fromPitch) * progress }),
        },
        { metroCameraFrame: true },
      );
    },
    duration,
    [0.215, 0.61, 0.355, 1],
  );
  const motion = { playback, target };
  cameraMotion.set(map, motion);
  void (async () => {
    const finished = await playback.finished;
    if (!finished || cameraMotion.get(map) !== motion) return;
    cameraMotion.delete(map);
    onSettled?.();
  })();
}
