import { animatePosition } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import type { Map as MapLibreMap } from "maplibre-gl";
import { normalizeBearing } from "./geo.js";
import type { MapCamera } from "./map.js";

interface CameraMotion {
  readonly playback: MotionPlayback;
  readonly zoom: number;
}

const cameraMotion = new WeakMap<MapLibreMap, CameraMotion>();

export function stopCameraMotion(map: MapLibreMap): void {
  cameraMotion.get(map)?.playback.cancel();
  cameraMotion.delete(map);
}

export function zoomDestination(map: MapLibreMap): number {
  return cameraMotion.get(map)?.zoom ?? map.getZoom();
}

/** Retargets the camera from the position already visible on the map. */
export function moveCamera(map: MapLibreMap, target: MapCamera, duration: number, onSettled?: () => void): void {
  stopCameraMotion(map);
  map.stop();
  const center = map.getCenter();
  const fromZoom = map.getZoom();
  const fromBearing = map.getBearing();
  const fromPitch = map.getPitch();
  const zoom = Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), target.zoom ?? fromZoom));
  const pitch = target.pitch ?? fromPitch;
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
          ...(target.zoom === undefined ? {} : { zoom: fromZoom + (zoom - fromZoom) * progress }),
          ...(target.bearing === undefined ? {} : { bearing: fromBearing + deltaBearing * progress }),
          ...(target.pitch === undefined ? {} : { pitch: fromPitch + (pitch - fromPitch) * progress }),
        },
        { metroCameraFrame: true },
      );
    },
    duration,
    [0.215, 0.61, 0.355, 1],
  );
  const motion = { playback, zoom };
  cameraMotion.set(map, motion);
  void (async () => {
    const finished = await playback.finished;
    if (!finished || cameraMotion.get(map) !== motion) return;
    cameraMotion.delete(map);
    onSettled?.();
  })();
}
