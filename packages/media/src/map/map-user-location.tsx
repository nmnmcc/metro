import { IconButton } from "@nmnmcc/metro-controls";
import { useEvent } from "@nmnmcc/metro-core";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { createPortal } from "react-dom";

import { useDelayedFlag } from "../internal/hooks.js";
import { MediaProgress } from "../internal/media-progress.js";
import { cameraDestination } from "./camera-motion.js";
import { defaultMapLabels, useMapContext } from "./context.js";
import { areaFeature, circleRing, insideBox } from "./geo.js";
import type { GeoPoint } from "./geo.js";
import { layerSource, projectOverlayPoint, useGeoJsonLayers, useLayerId } from "./map-layers.js";

/**
 * `idle`: waiting for the user to ask (permission not yet given). `locating`: waiting for a position.
 * `active`: showing the position. `denied`, `unavailable`, `insecure`: why no position is shown.
 */
export type UserLocationStatus = "idle" | "locating" | "active" | "denied" | "unavailable" | "insecure";

/** A position reported by the device. */
export interface UserPosition {
  location: GeoPoint;
  /** Radius of the 95% confidence circle, in meters. */
  accuracy: number;
  /** Direction of travel in degrees from north, when moving. */
  heading: number | null;
}

export interface MapUserLocationProps {
  /** Watch the device position. `true` by default. */
  active?: boolean;
  /** Keep the map centered on the position as it changes. `false` by default. */
  follow?: boolean;
  /** Ask for the most accurate position (uses more power). */
  highAccuracy?: boolean;
  /** Show the "Show my location" button with the map controls. `true` by default. */
  button?: boolean;
  onLocationChange?: (position: UserPosition) => void;
  onStatusChange?: (status: UserLocationStatus) => void;
  onError?: (error: GeolocationPositionError | Error) => void;
}

async function geolocationPermission(): Promise<PermissionState | null> {
  try {
    if (!("permissions" in navigator)) return null;
    return (await navigator.permissions.query({ name: "geolocation" })).state;
  } catch {
    return null;
  }
}

/**
 * The user's position on the map: a diamond with an accent center, inside a translucent accuracy circle. Asks for
 * location only when the user presses "Show my location" (or when permission was already given), explains
 * when location is off, and stops watching when it unmounts.
 */
export function MapUserLocation({
  active = true,
  follow = false,
  highAccuracy = false,
  button = true,
  onLocationChange,
  onStatusChange,
  onError,
}: MapUserLocationProps): ReactElement | null {
  const context = useMapContext("MapUserLocation");
  const { map, flyTo, status: mapStatus, controls, labels } = context;
  const markerRef = useRef<HTMLDivElement>(null);
  const [{ status, attempt }, setStatusState] = useState<{ status: UserLocationStatus; attempt: number }>({
    status: "idle",
    attempt: 0,
  });
  const statusRef = useRef<UserLocationStatus>("idle");
  const [lastPosition, setPosition] = useState<UserPosition | null>(null);
  const [request, setRequest] = useState(0);
  const locating = useDelayedFlag(active && status === "locating", attempt);
  const centerNext = useRef(false);
  const layerId = useLayerId();
  const position = active && status === "active" ? lastPosition : null;

  const setStatus = useEvent((next: UserLocationStatus) => {
    if (statusRef.current === next) return;
    statusRef.current = next;
    setStatusState((current) => ({ status: next, attempt: current.attempt + (next === "locating" ? 1 : 0) }));
    onStatusChange?.(next);
  });
  const stopTracking = useEvent(() => {
    centerNext.current = false;
    setRequest(0);
    setPosition(null);
    setStatus("idle");
  });
  const reportLocation = useEvent((next: UserPosition) => onLocationChange?.(next));
  const reportError = useEvent((error: GeolocationPositionError | Error) => onError?.(error));
  const centerOn = useEvent((target: UserPosition) => {
    if (map) flyTo({ center: target.location, zoom: Math.max(cameraDestination(map).zoom, 15) });
  });
  const receivePosition = useEvent((result: GeolocationPosition) => {
    if (!active) return;
    const next: UserPosition = {
      location: { latitude: result.coords.latitude, longitude: result.coords.longitude },
      accuracy: result.coords.accuracy,
      heading: Number.isFinite(result.coords.heading) ? result.coords.heading : null,
    };
    setPosition(next);
    setStatus("active");
    reportLocation(next);
    if (centerNext.current) {
      centerNext.current = false;
      if (!follow) centerOn(next);
    }
  });

  // Keep the permission check and the watch in one attempt. A click supersedes an outstanding permission check.
  useEffect(() => {
    if (!active) {
      stopTracking();
      return;
    }
    if (!window.isSecureContext) {
      setStatus("insecure");
      return;
    }
    if (!("geolocation" in navigator)) {
      setStatus("unavailable");
      return;
    }
    const { geolocation } = navigator;

    let disposed = false;
    if (!request) {
      const checkPermission = async (): Promise<void> => {
        const state = await geolocationPermission();
        if (disposed) return;
        if (state === "granted") setRequest((current) => current || 1);
        else if (state === "denied") setStatus("denied");
      };
      void checkPermission();
      return () => {
        disposed = true;
      };
    }

    setStatus("locating");
    let watch: number | undefined;
    try {
      watch = geolocation.watchPosition(
        (result) => {
          if (!disposed) receivePosition(result);
        },
        (error) => {
          if (disposed) return;
          setStatus(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable");
          reportError(error);
        },
        { enableHighAccuracy: highAccuracy, maximumAge: 10_000, timeout: 30_000 },
      );
    } catch (error) {
      setStatus("unavailable");
      reportError(error instanceof Error ? error : new Error(String(error)));
    }
    return () => {
      disposed = true;
      if (watch !== undefined) geolocation.clearWatch(watch);
    };
  }, [active, request, highAccuracy, setStatus, stopTracking, receivePosition, reportError]);

  useEffect(() => {
    if (active && follow && position) centerOn(position);
  }, [active, follow, position, centerOn]);

  // Accuracy circle.
  const accuracyColor = context.resolveColor("var(--metro-accent)");
  const source = layerSource(layerId);
  useGeoJsonLayers(
    context,
    layerId,
    position
      ? areaFeature([
          circleRing(position.location, position.accuracy).map(([longitude, latitude]) => ({ latitude, longitude })),
        ])
      : { type: "FeatureCollection", features: [] },
    [
      { id: `${layerId}-accuracy`, type: "fill", source, paint: { "fill-color": accuracyColor, "fill-opacity": 0.15 } },
      {
        id: `${layerId}-accuracy-edge`,
        type: "line",
        source,
        paint: { "line-color": accuracyColor, "line-width": 1, "line-opacity": 0.6 },
      },
    ],
  );

  // Marker placement.
  const latitude = position?.location.latitude;
  const longitude = position?.location.longitude;
  useLayoutEffect(() => {
    if (!map || latitude === undefined || longitude === undefined) return;
    const place = (): void => {
      const marker = markerRef.current;
      if (!marker) return;
      const point = projectOverlayPoint(map, longitude, latitude);
      const canvas = map.getCanvas();
      marker.style.translate = `${point.x}px ${point.y}px`;
      marker.toggleAttribute(
        "data-offscreen",
        !insideBox(point.x, point.y, canvas.clientWidth, canvas.clientHeight, 24),
      );
    };
    place();
    map.on("move", place);
    map.on("resize", place);
    return () => {
      map.off("move", place);
      map.off("resize", place);
    };
  }, [map, latitude, longitude]);

  if (mapStatus !== "ready") return null;
  const locatingLabel = labels.locationLocating ?? defaultMapLabels.locationLocating;
  const message = locating
    ? locatingLabel
    : status === "denied"
      ? labels.locationDenied
      : status === "unavailable"
        ? labels.locationUnavailable
        : status === "insecure"
          ? labels.locationInsecure
          : "";

  return (
    <>
      {position && (
        <div ref={markerRef} className="metro-map-user-location">
          <span className="metro-visually-hidden">{labels.yourLocation}</span>
        </div>
      )}
      <output className="metro-map-location-status" dir="auto">
        {message}
      </output>
      {locating && <MediaProgress label={locatingLabel} />}
      {button &&
        controls &&
        createPortal(
          <IconButton
            className="metro-map-locate"
            icon="location"
            label={labels.myLocation}
            disabled={!active || status === "insecure" || !("geolocation" in navigator)}
            onClick={() => {
              if (position) centerOn(position);
              else {
                centerNext.current = true;
                if (status !== "locating") setRequest((current) => current + 1);
              }
            }}
          />,
          controls,
        )}
    </>
  );
}
