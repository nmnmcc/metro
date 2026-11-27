import { Icon, classes, useEvent, useMetroPlatform, useMetroTheme } from "@nmnmcc/metro-core";
import { Button, IconButton, Text } from "@nmnmcc/metro-controls";
import { useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, CSSProperties, KeyboardEvent, ReactElement, ReactNode, Ref } from "react";
import type { Map as MapLibreMap, StyleSpecification } from "maplibre-gl";
import { MediaProgress } from "../internal/media-progress.js";
import { cameraDestination, clampPitch, clampZoom, moveCamera, stopCameraMotion } from "./camera-motion.js";
import { MapContext, defaultMapLabels } from "./context.js";
import type { MapContextValue, MapLabels, MapStatus } from "./context.js";
import { fromLngLat, normalizeBearing, sameAngle, samePoint, toPosition } from "./geo.js";
import type { GeoPoint } from "./geo.js";

/** A map style: a style document URL or object (any provider). */
export type MapStyle = string | StyleSpecification;

/** Separate styles for the light and dark Metro themes. */
export interface ThemedMapStyle {
  light: MapStyle;
  dark: MapStyle;
}

/** Camera movement for {@link MapHandle.flyTo}. */
export interface MapCamera {
  center?: GeoPoint;
  zoom?: number;
  bearing?: number;
  pitch?: number;
}

/** Imperative map methods. */
export interface MapHandle {
  /** The map engine (MapLibre GL JS), once ready. */
  readonly map: MapLibreMap | null;
  readonly status: MapStatus;
  zoomIn(): void;
  zoomOut(): void;
  /** Turns the map back to north and flat. */
  resetRotation(): void;
  /** Moves the camera with the Metro ease (an instant jump with reduced motion). */
  flyTo(camera: MapCamera): void;
}

export interface MapProps extends Omit<ComponentPropsWithRef<"div">, "ref" | "children" | "onLoad" | "onError"> {
  center?: GeoPoint;
  defaultCenter?: GeoPoint;
  onCenterChange?: (center: GeoPoint) => void;
  /** Zoom level (0 shows the whole world in 512 px). */
  zoom?: number;
  defaultZoom?: number;
  onZoomChange?: (zoom: number) => void;
  /** Compass direction at the top of the map, in degrees clockwise from north. */
  bearing?: number;
  defaultBearing?: number;
  onBearingChange?: (bearing: number) => void;
  /** Tilt in degrees from looking straight down. */
  pitch?: number;
  defaultPitch?: number;
  onPitchChange?: (pitch: number) => void;
  /** Style document (URL or object), or one per theme. Without it the map is a plain canvas-colored surface. */
  mapStyle?: MapStyle | ThemedMapStyle;
  /** Which themed style to draw. Defaults to the Metro theme. */
  colorScheme?: "light" | "dark";
  minZoom?: number;
  maxZoom?: number;
  maxPitch?: number;
  /** Respond to pointer, touch and keyboard input. Read when the map is created. Defaults to `true`. */
  interactive?: boolean;
  /** Show the zoom in / zoom out buttons. Defaults to `true`. */
  zoomControls?: boolean;
  /** Show the north arrow that resets rotation and tilt while the map is rotated. Defaults to `true`. */
  rotationControl?: boolean;
  /**
   * URL of the engine's worker script (`maplibre-gl/dist/maplibre-gl-worker.mjs`), for bundlers that move the
   * library away from it. With Vite: `import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url"`.
   */
  workerUrl?: string;
  /** Accessible name. Defaults to `labels.map`. */
  label?: string;
  labels?: Partial<MapLabels>;
  /** Imperative methods and the engine instance. */
  ref?: Ref<MapHandle>;
  /** A click or tap on the map (not on a pin). */
  onMapClick?: (location: GeoPoint) => void;
  /** The engine and the first style finished loading. */
  onLoad?: () => void;
  onError?: (error: unknown) => void;
  /** `MapPin`, `MapLine`, `MapArea` and `MapUserLocation`. */
  children?: ReactNode;
}

type Engine = typeof import("maplibre-gl");
let engineLoader: Promise<Engine> | undefined;

/** Loads the map engine on first use, so pages without a map don't pay for it. */
function loadEngine(): Promise<Engine> {
  engineLoader ??= import("maplibre-gl").catch((error: unknown) => {
    engineLoader = undefined;
    throw error;
  });
  return engineLoader;
}

/** Whether the browser can create a WebGL context (the probe context is released at once). */
function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!context) return false;
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function isThemed(style: MapStyle | ThemedMapStyle): style is ThemedMapStyle {
  return typeof style === "object" && "light" in style && "dark" in style && !("version" in style);
}

function blankStyle(color: string): StyleSpecification {
  return {
    version: 8,
    sources: {},
    layers: [{ id: "background", type: "background", paint: { "background-color": color } }],
  };
}

/** Resolves any CSS color, including custom-property tokens, against `element`. */
function cssColor(element: HTMLElement | null, value: string): string {
  if (!element) return value;
  const probe = document.createElement("span");
  probe.style.color = value;
  probe.style.display = "none";
  element.append(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  return resolved || value;
}

/**
 * An interactive Metro map drawn by MapLibre GL JS from any style provider. Pan by dragging, flicking or the
 * arrow keys; zoom by pinching, the wheel, double-tap, +/− keys or the zoom buttons; rotate and tilt with two
 * fingers or Shift+arrows, and return north with the north arrow. Pins are focusable buttons drawn as Metro
 * callouts; lines, areas and the user's location are declarative children. Light and dark styles follow the
 * Metro theme. Without WebGL the map explains why and lists its pins.
 */
export function Map({
  center: centerProp,
  defaultCenter = { latitude: 0, longitude: 0 },
  onCenterChange,
  zoom: zoomProp,
  defaultZoom = 1,
  onZoomChange,
  bearing: bearingProp,
  defaultBearing = 0,
  onBearingChange,
  pitch: pitchProp,
  defaultPitch = 0,
  onPitchChange,
  mapStyle,
  colorScheme,
  minZoom = 0,
  maxZoom = 22,
  maxPitch = 60,
  interactive = true,
  zoomControls = true,
  rotationControl = true,
  workerUrl,
  label,
  labels: labelOverrides,
  ref,
  onMapClick,
  onLoad,
  onError,
  children,
  className,
  style,
  ...props
}: MapProps): ReactElement {
  const labels: MapLabels = { ...defaultMapLabels, ...labelOverrides };
  const platform = useMetroPlatform();
  const metroTheme = useMetroTheme();
  const scheme = colorScheme ?? metroTheme;
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasHost = useRef<HTMLDivElement>(null);
  const [controlsHost, setControlsHost] = useState<HTMLDivElement | null>(null);
  const [engine, setEngine] = useState<MapLibreMap | null>(null);
  const [status, setStatus] = useState<MapStatus>("loading");
  const [styleVersion, setStyleVersion] = useState(0);
  const [styleReady, setStyleReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [showProgress, setShowProgress] = useState(false);
  const [rotation, setRotation] = useState({
    bearing: bearingProp ?? defaultBearing,
    pitch: pitchProp ?? defaultPitch,
  });
  const [zoomLimits, setZoomLimits] = useState({ atMin: false, atMax: false });
  const helpId = useId();

  // The engine holds the live camera. Changes are reported, not stored, so panning does not re-render React.
  const camera = useRef({
    center: centerProp ?? defaultCenter,
    zoom: zoomProp ?? defaultZoom,
    bearing: bearingProp ?? defaultBearing,
    pitch: pitchProp ?? defaultPitch,
  });
  // Style for the current theme. Style objects are compared by content.
  const resolveStyle = useEvent((): MapStyle => {
    if (!mapStyle) return blankStyle(cssColor(rootRef.current, "var(--metro-canvas)"));
    return isThemed(mapStyle) ? mapStyle[scheme] : mapStyle;
  });
  const chosenStyle = mapStyle ? (isThemed(mapStyle) ? mapStyle[scheme] : mapStyle) : null;
  const styleKey = `${scheme}|${typeof chosenStyle === "string" ? chosenStyle : JSON.stringify(chosenStyle)}`;

  const resolveColor = useCallback(
    (value: string): string => cssColor(rootRef.current, value),
    // biome-ignore lint/correctness/useExhaustiveDependencies: colors change with the theme.
    [scheme, metroTheme],
  );

  const report = useEvent((instance: MapLibreMap) => {
    const last = camera.current;
    const center = fromLngLat(instance.getCenter().wrap());
    const zoom = instance.getZoom();
    const bearing = normalizeBearing(instance.getBearing());
    const pitch = instance.getPitch();
    camera.current = { center, zoom, bearing, pitch };
    if (!samePoint(center, last.center)) onCenterChange?.(center);
    if (Math.abs(zoom - last.zoom) > 1e-9) onZoomChange?.(zoom);
    if (!sameAngle(bearing, last.bearing)) onBearingChange?.(bearing);
    if (Math.abs(pitch - last.pitch) > 1e-9) onPitchChange?.(pitch);
  });
  const syncRotation = useEvent((instance: MapLibreMap) => {
    const next = { bearing: normalizeBearing(instance.getBearing()), pitch: instance.getPitch() };
    setRotation((current) =>
      sameAngle(current.bearing, next.bearing, 0.01) && Math.abs(current.pitch - next.pitch) < 0.01 ? current : next,
    );
  });
  const syncZoomLimits = useEvent((instance: MapLibreMap) => {
    const value = instance.getZoom();
    const next = { atMin: value <= instance.getMinZoom(true) + 1e-6, atMax: value >= instance.getMaxZoom() - 1e-6 };
    setZoomLimits((current) => (current.atMin === next.atMin && current.atMax === next.atMax ? current : next));
  });
  const applyControlled = useEvent((instance: MapLibreMap) => {
    const target: { center?: [number, number]; zoom?: number; bearing?: number; pitch?: number } = {};
    const zoom = zoomProp === undefined ? instance.getZoom() : clampZoom(instance, zoomProp);
    const pitch = pitchProp === undefined ? instance.getPitch() : clampPitch(instance, pitchProp);
    if (centerProp && !samePoint(fromLngLat(instance.getCenter().wrap()), centerProp))
      target.center = toPosition(centerProp);
    if (Math.abs(instance.getZoom() - zoom) > 1e-6) target.zoom = zoom;
    if (bearingProp !== undefined && !sameAngle(instance.getBearing(), bearingProp)) target.bearing = bearingProp;
    if (Math.abs(instance.getPitch() - pitch) > 1e-6) target.pitch = pitch;
    if (Object.keys(target).length > 0) {
      stopCameraMotion(instance);
      instance.jumpTo(target, { metroCameraFrame: true });
    }
  });
  const fail = useEvent((error: unknown) => {
    setStatus("error");
    onError?.(error);
  });
  const loaded = useEvent(() => onLoad?.());
  const clicked = useEvent((location: GeoPoint) => onMapClick?.(location));

  // Create the engine (lazily loaded) once per attempt; remove it on unmount.
  useEffect(() => {
    const container = canvasHost.current;
    if (!container) return;
    if (!webglAvailable()) {
      setStatus("unsupported");
      return;
    }
    let disposed = false;
    let instance: MapLibreMap | undefined;
    let ready = false;
    setStatus("loading");
    loadEngine().then(
      (library) => {
        if (disposed) return;
        if (workerUrl) library.setWorkerUrl(workerUrl);
        const initial = camera.current;
        try {
          instance = new library.Map({
            container,
            style: resolveStyle(),
            center: toPosition(initial.center),
            zoom: initial.zoom,
            bearing: initial.bearing,
            pitch: initial.pitch,
            minZoom,
            maxZoom,
            maxPitch,
            interactive,
            attributionControl: { compact: false },
            maplibreLogo: false,
            locale: { "Map.Title": label ?? labels.map },
          });
        } catch (error) {
          fail(error);
          return;
        }
        const map = instance;
        map.getCanvas().setAttribute("aria-describedby", helpId);
        map.on("load", () => {
          ready = true;
          setEngine(map);
          setStatus("ready");
          syncRotation(map);
          syncZoomLimits(map);
          loaded();
        });
        map.on("style.load", () => {
          setStyleReady(true);
          setStyleVersion((value) => value + 1);
        });
        map.on("error", (event) => {
          if (!ready) fail(event.error);
          else onError?.(event.error);
        });
        map.on("move", () => report(map));
        map.on("rotate", () => syncRotation(map));
        map.on("pitch", () => syncRotation(map));
        map.on("zoomend", () => syncZoomLimits(map));
        // A controlled camera that the owner did not update snaps back when the gesture ends.
        map.on("moveend", (event) => {
          if (!("metroCameraFrame" in event)) applyControlled(map);
        });
        map.on("movestart", (event) => {
          if ("originalEvent" in event) stopCameraMotion(map);
        });
        map.on("click", (event) => clicked(fromLngLat(event.lngLat)));
      },
      (error: unknown) => {
        if (!disposed) fail(error);
      },
    );
    return () => {
      disposed = true;
      if (instance) {
        stopCameraMotion(instance);
        instance.remove();
      }
      setEngine(null);
      setStyleReady(false);
    };
    // biome-ignore lint/correctness/useExhaustiveDependencies: the engine is created once per attempt; later prop changes are applied below.
  }, [attempt]);

  // Controlled camera changes.
  useEffect(() => {
    if (engine) applyControlled(engine);
  }, [engine, centerProp?.latitude, centerProp?.longitude, zoomProp, bearingProp, pitchProp, applyControlled]);

  // Theme and style changes.
  const appliedStyle = useRef(styleKey);
  useEffect(() => {
    if (!engine || appliedStyle.current === styleKey) return;
    appliedStyle.current = styleKey;
    // A full reload (no diff) fires `style.load`, after which pins' lines and areas are added again.
    setStyleReady(false);
    engine.setStyle(resolveStyle(), { diff: false });
  }, [engine, styleKey, resolveStyle]);

  // Limits and accessible name.
  useEffect(() => {
    if (!engine) return;
    if (minZoom > engine.getMaxZoom()) {
      engine.setMaxZoom(maxZoom);
      engine.setMinZoom(minZoom);
    } else {
      engine.setMinZoom(minZoom);
      engine.setMaxZoom(maxZoom);
    }
    engine.setMaxPitch(maxPitch);
    applyControlled(engine);
    syncZoomLimits(engine);
  }, [engine, minZoom, maxZoom, maxPitch, applyControlled, syncZoomLimits]);
  useEffect(() => {
    engine?.getCanvas().setAttribute("aria-label", label ?? labels.map);
  }, [engine, label, labels.map]);

  // Follow the element's size (the engine only watches the window).
  useEffect(() => {
    const container = canvasHost.current;
    if (!engine || !container) return;
    const observer = new ResizeObserver(() => engine.resize());
    observer.observe(container);
    return () => observer.disconnect();
  }, [engine]);

  // Progress appears only when loading takes longer than about 500 ms (METRO.md §6.3).
  useEffect(() => {
    if (status !== "loading") {
      setShowProgress(false);
      return;
    }
    const timer = setTimeout(() => setShowProgress(true), 500);
    return () => clearTimeout(timer);
  }, [status]);

  const flyTo = useEvent((target: MapCamera): void => {
    if (engine) moveCamera(engine, target, 550, () => applyControlled(engine));
  });
  const moveInteractive = useEvent((target: MapCamera): void => {
    if (engine) moveCamera(engine, target, 300, () => applyControlled(engine));
  });
  const zoomBy = useEvent((delta: number): void => {
    if (engine) moveInteractive({ zoom: cameraDestination(engine).zoom + delta });
  });
  const zoomIn = useEvent(() => zoomBy(1));
  const zoomOut = useEvent(() => zoomBy(-1));
  const resetRotation = useEvent(() => {
    moveInteractive({ bearing: 0, pitch: 0 });
  });
  const onCanvasKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (
      !engine ||
      !interactive ||
      event.target !== engine.getCanvas() ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    const step = event.shiftKey ? 2 : 1;
    switch (event.key) {
      case "+":
      case "=":
        zoomBy(step);
        break;
      case "-":
        zoomBy(-step);
        break;
      case "ArrowLeft":
      case "ArrowRight":
      case "ArrowUp":
      case "ArrowDown": {
        const x = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
        const y = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
        const destination = cameraDestination(engine);
        if (event.shiftKey) {
          moveInteractive({ bearing: destination.bearing + x * 15, pitch: destination.pitch - y * 10 });
        } else {
          const current = engine.project(toPosition(destination.center));
          moveInteractive({ center: fromLngLat(engine.unproject([current.x + x * 100, current.y + y * 100])) });
        }
        break;
      }
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
  useImperativeHandle(ref, () => ({ map: engine, status, zoomIn, zoomOut, resetRotation, flyTo }), [
    engine,
    flyTo,
    resetRotation,
    status,
    zoomIn,
    zoomOut,
  ]);

  const context = useMemo<MapContextValue>(
    () => ({
      map: engine,
      flyTo,
      status,
      styleVersion: styleReady ? styleVersion : -1,
      controls: controlsHost,
      resolveColor,
      labels,
    }),
    // biome-ignore lint/correctness/useExhaustiveDependencies: labels are compared through their text.
    [
      engine,
      flyTo,
      status,
      styleVersion,
      styleReady,
      controlsHost,
      resolveColor,
      JSON.stringify(labelOverrides ?? null),
    ],
  );

  const rotated = !sameAngle(rotation.bearing, 0, 0.5) || rotation.pitch > 0.5;
  const unavailable = status === "unsupported" || status === "error";

  return (
    <div
      {...props}
      ref={rootRef}
      role="group"
      aria-label={label ?? labels.map}
      aria-busy={status === "loading" || undefined}
      className={classes("metro-map", `metro-map--${platform}`, className)}
      style={{ ...style, "--metro-map-bearing": `${rotation.bearing}deg` } as CSSProperties}
      data-status={status}
      data-color-scheme={scheme}
    >
      <div
        ref={canvasHost}
        className="metro-map-canvas"
        dir="ltr"
        hidden={unavailable}
        onKeyDownCapture={onCanvasKeyDown}
      />
      <p id={helpId} className="metro-visually-hidden">
        {labels.keyboardHelp}
      </p>
      <MapContext value={context}>
        {status === "ready" && (
          <div className="metro-map-overlay" dir="ltr">
            {children}
          </div>
        )}
        {unavailable && (
          <div className="metro-map-message" role="alert">
            <Icon name="map" />
            <Text as="p" textStyle="subtitle">
              {labels.unavailableTitle}
            </Text>
            <Text as="p" textStyle="body" muted>
              {status === "unsupported" ? labels.unsupportedMessage : labels.errorMessage}
            </Text>
            {status === "error" && <Button onClick={() => setAttempt((value) => value + 1)}>{labels.retry}</Button>}
          </div>
        )}
        {unavailable && children !== undefined && (
          <div className="metro-map-places" role="list" aria-label={labels.places}>
            {children}
          </div>
        )}
      </MapContext>
      {showProgress && <MediaProgress label={labels.loading} />}
      {status === "ready" && (
        <div ref={setControlsHost} className="metro-map-controls">
          {rotationControl && rotated && (
            <IconButton
              className="metro-map-compass"
              icon="up"
              label={labels.resetRotation}
              onClick={(event) => {
                if (event.currentTarget.ownerDocument.activeElement === event.currentTarget) {
                  engine?.getCanvas().focus({ preventScroll: true });
                }
                resetRotation();
              }}
            />
          )}
          {zoomControls && (
            <>
              <IconButton icon="zoom-in" label={labels.zoomIn} disabled={zoomLimits.atMax} onClick={zoomIn} />
              <IconButton icon="zoom-out" label={labels.zoomOut} disabled={zoomLimits.atMin} onClick={zoomOut} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
