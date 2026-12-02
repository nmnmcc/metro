import { Button, IconButton, Text } from "@nmnmcc/metro-controls";
import { Icon, classes, useEvent, useMetroPlatform, useMetroTheme } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import type * as MapLibre from "maplibre-gl";
import type { Map as MapLibreMap, MapMouseEvent, StyleSpecification } from "maplibre-gl";
import { useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, MouseEvent, ReactElement, ReactNode, Ref } from "react";

import { useDelayedFlag } from "../internal/hooks.js";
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

/** Camera movement for `MapHandle.flyTo`. */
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
  /** Which themed style to draw. The default is the Metro theme. */
  colorScheme?: "light" | "dark";
  minZoom?: number;
  maxZoom?: number;
  maxPitch?: number;
  /** Respond to pointer, touch and keyboard input. Read when the map is created. `true` by default. */
  interactive?: boolean;
  /** Show the zoom in / zoom out buttons. `true` by default. */
  zoomControls?: boolean;
  /** Show the north arrow that resets rotation and tilt while the map is rotated. `true` by default. */
  rotationControl?: boolean;
  /**
   * URL of the engine's worker script (`maplibre-gl/dist/maplibre-gl-worker.mjs`), for bundlers that move the
   * library away from it. With Vite: `import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url"`.
   */
  workerUrl?: string;
  /** Accessible name. The default is `labels.map`. */
  label?: string;
  labels?: Partial<MapLabels>;
  /** Methods the app can call and the engine instance. */
  ref?: Ref<MapHandle>;
  /** A click or tap on the map (not on a pin). */
  onMapClick?: (location: GeoPoint) => void;
  /** The engine and the first style finished loading. */
  onLoad?: () => void;
  onError?: (error: unknown) => void;
  /** `MapPin`, `MapLine`, `MapArea` and `MapUserLocation`. */
  children?: ReactNode;
}

type Engine = typeof MapLibre;
let engineLoader: Promise<Engine> | undefined;

/** Loads the map engine on first use, so pages without a map don't pay for it. */
function loadEngine(): Promise<Engine> {
  engineLoader ??= import("maplibre-gl").catch((error: unknown) => {
    engineLoader = undefined;
    throw error;
  });
  return engineLoader;
}

/** Whether the browser can create the WebGL 2 context the map needs. */
function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", { alpha: true, depth: true, stencil: true });
    if (!context) return false;
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

const DEFAULT_CENTER: GeoPoint = { latitude: 0, longitude: 0 };
/** Progress appears only when loading takes longer than about 500 ms. */
const PROGRESS_DELAY = 500;

/** Moves the engine to the controlled camera values at once. Axes left out stay where they are. */
function jumpToControlled(
  instance: MapLibreMap,
  controlled: { [Axis in keyof MapCamera]-?: MapCamera[Axis] | undefined },
): void {
  const target: { center?: [number, number]; zoom?: number; bearing?: number; pitch?: number } = {};
  const zoom = controlled.zoom === undefined ? instance.getZoom() : clampZoom(instance, controlled.zoom);
  const pitch = controlled.pitch === undefined ? instance.getPitch() : clampPitch(instance, controlled.pitch);
  if (controlled.center && !samePoint(fromLngLat(instance.getCenter().wrap()), controlled.center))
    target.center = toPosition(controlled.center);
  if (Math.abs(instance.getZoom() - zoom) > 1e-6) target.zoom = zoom;
  if (controlled.bearing !== undefined && !sameAngle(instance.getBearing(), controlled.bearing))
    target.bearing = controlled.bearing;
  if (Math.abs(instance.getPitch() - pitch) > 1e-6) target.pitch = pitch;
  if (Object.keys(target).length > 0) {
    stopCameraMotion(instance);
    instance.jumpTo(target, { metroCameraFrame: true });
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

/**
 * Resolves any CSS color, including custom-property tokens, against `element`. Tokens use `light-dark()`, so the
 * probe takes the color scheme the map draws in.
 */
function cssColor(element: HTMLElement | null, value: string, scheme: "light" | "dark"): string {
  if (!element) return value;
  const probe = element.ownerDocument.createElement("span");
  probe.style.color = value;
  probe.style.colorScheme = scheme;
  probe.style.display = "none";
  element.append(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  return resolved || value;
}

/**
 * MapLibre GL JS draws this map with a style from any provider. Drag, flick, or press an arrow to pan. Pinch,
 * wheel, double-tap, use +/−, or use the zoom buttons to zoom. Use two fingers or Shift+arrow keys to turn and
 * tilt. The north arrow restores north. Pins are buttons with callout text and take focus. Pass lines, areas, and
 * the user’s location as children. The map follows the Metro light or dark theme. Without WebGL 2 it gives a reason
 * and lists its pins.
 */
export function Map({
  center: centerProp,
  defaultCenter = DEFAULT_CENTER,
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
  const labels = useMemo<MapLabels>(() => ({ ...defaultMapLabels, ...labelOverrides }), [labelOverrides]);
  const platform = useMetroPlatform();
  const metroTheme = useMetroTheme();
  const scheme = colorScheme ?? metroTheme;
  const rootRef = useRef<HTMLDivElement>(null);
  // Each attempt gets a fresh canvas host, so "Try again" creates a new engine.
  const [canvasHost, setCanvasHost] = useState<HTMLDivElement | null>(null);
  const [controlsHost, setControlsHost] = useState<HTMLDivElement | null>(null);
  const [mapInstance, setMapInstance] = useState<MapLibreMap | null>(null);
  const [status, setStatus] = useState<MapStatus>("loading");
  const [styleVersion, setStyleVersion] = useState(0);
  const [styleReady, setStyleReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const engine = status === "ready" ? mapInstance : null;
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
  const chosenStyle = mapStyle ? (isThemed(mapStyle) ? mapStyle[scheme] : mapStyle) : null;
  const styleKey = useMemo(
    () => `${scheme}|${typeof chosenStyle === "string" ? chosenStyle : JSON.stringify(chosenStyle)}`,
    [scheme, chosenStyle],
  );
  const loading = status === "loading" || (status === "ready" && !styleReady);
  const showProgress = useDelayedFlag(loading, `${attempt}|${styleKey}`, PROGRESS_DELAY);
  const resolveStyle = useEvent(
    (): MapStyle => chosenStyle ?? blankStyle(cssColor(rootRef.current, "var(--metro-canvas)", scheme)),
  );
  // A new function for each scheme tells shapes to resolve their colors again.
  const resolveColor = useCallback((value: string): string => cssColor(rootRef.current, value, scheme), [scheme]);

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
  const applyControlled = useEvent((instance: MapLibreMap) =>
    jumpToControlled(instance, { center: centerProp, zoom: zoomProp, bearing: bearingProp, pitch: pitchProp }),
  );
  const reportLoad = useEvent(() => onLoad?.());
  const reportError = useEvent((error: unknown) => onError?.(error));
  const reportClick = useEvent((event: MapMouseEvent) => onMapClick?.(fromLngLat(event.lngLat.wrap())));
  const fail = useEvent((error: unknown) => {
    const root = rootRef.current;
    if (root?.contains(root.ownerDocument.activeElement)) root.focus({ preventScroll: true });
    setStatus("error");
    reportError(error);
  });
  const appliedStyle = useRef(styleKey);
  // Options are read when the engine is created; the effects below apply later changes.
  const createEngine = useEvent((library: Engine, container: HTMLDivElement): MapLibreMap => {
    if (workerUrl) library.setWorkerUrl(workerUrl);
    const initial = camera.current;
    appliedStyle.current = styleKey;
    const map = new library.Map({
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
    if (interactive) map.getCanvas().setAttribute("aria-describedby", helpId);
    let loaded = false;
    let styleLoaded = false;
    map.on("load", () => {
      loaded = true;
      setStatus("ready");
      syncRotation(map);
      syncZoomLimits(map);
      reportLoad();
    });
    map.on("styledataloading", () => {
      styleLoaded = false;
      setStyleReady(false);
    });
    map.on("style.load", () => {
      styleLoaded = true;
      setStyleReady(true);
      setStyleVersion((value) => value + 1);
      syncZoomLimits(map);
      if (loaded) setStatus("ready");
    });
    map.on("error", (event) => {
      // A missing tile or sprite can leave the rest of the map usable.
      if (styleLoaded) reportError(event.error);
      else {
        stopCameraMotion(map);
        fail(event.error);
      }
    });
    map.on("move", () => report(map));
    map.on("rotate", () => syncRotation(map));
    map.on("pitch", () => syncRotation(map));
    map.on("zoomend", () => syncZoomLimits(map));
    map.on("resize", () => syncZoomLimits(map));
    // A controlled camera that the owner did not update snaps back when the gesture ends.
    map.on("moveend", (event) => {
      if (!("metroCameraFrame" in event)) applyControlled(map);
    });
    map.on("movestart", (event) => {
      if ("originalEvent" in event) stopCameraMotion(map);
    });
    map.on("click", reportClick);
    return map;
  });

  // Load the engine on first use and create one map for each canvas host. Remove it on unmount.
  useEffect(() => {
    if (!canvasHost) return;
    let disposed = false;
    let opened: MapLibreMap | undefined;
    const open = async (): Promise<void> => {
      // Check before loading the engine, so browsers without WebGL do not download it.
      if (!webglAvailable()) {
        setStatus("unsupported");
        return;
      }
      try {
        const library = await loadEngine();
        if (!disposed) {
          opened = createEngine(library, canvasHost);
          setMapInstance(opened);
        }
      } catch (error) {
        if (!disposed) fail(error);
      }
    };
    void open();
    return () => {
      disposed = true;
      if (opened) {
        stopCameraMotion(opened);
        opened.remove();
      }
      setMapInstance(null);
      setStyleReady(false);
    };
  }, [canvasHost, createEngine, fail]);

  // Controlled camera changes.
  const centerLatitude = centerProp?.latitude;
  const centerLongitude = centerProp?.longitude;
  useEffect(() => {
    if (!engine) return;
    const center =
      centerLatitude === undefined || centerLongitude === undefined
        ? undefined
        : { latitude: centerLatitude, longitude: centerLongitude };
    jumpToControlled(engine, { center, zoom: zoomProp, bearing: bearingProp, pitch: pitchProp });
  }, [engine, centerLatitude, centerLongitude, zoomProp, bearingProp, pitchProp]);

  // Theme and style changes.
  useEffect(() => {
    if (!mapInstance || mapInstance.getContainer() !== canvasHost || appliedStyle.current === styleKey) return;
    appliedStyle.current = styleKey;
    setStatus((current) => (current === "error" ? "loading" : current));
    // A full reload fires `style.load` even after the first load failed and rebuilds the overlay layers.
    mapInstance.setStyle(resolveStyle(), { diff: false });
  }, [mapInstance, canvasHost, styleKey, resolveStyle]);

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
    [engine, flyTo, status, styleVersion, styleReady, controlsHost, resolveColor, labels],
  );

  const rotated = !sameAngle(rotation.bearing, 0, 0.5) || rotation.pitch > 0.5;
  const unavailable = status === "unsupported" || status === "error";
  const rootStyle: MetroStyle = {
    // Pins and controls follow the scheme of the drawn map.
    ...(colorScheme ? { colorScheme } : {}),
    ...style,
    "--metro-map-bearing": `${rotation.bearing}deg`,
  };
  const retry = (event: MouseEvent<HTMLButtonElement>): void => {
    // The button leaves with the message, so focus stays on the map.
    if (event.currentTarget.ownerDocument.activeElement === event.currentTarget) {
      rootRef.current?.focus({ preventScroll: true });
    }
    setStatus("loading");
    setAttempt((value) => value + 1);
  };

  return (
    <div
      {...props}
      ref={rootRef}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the map names its pins and controls as one group; fieldset would add form semantics.
      role="group"
      tabIndex={props.tabIndex ?? -1}
      aria-label={label ?? labels.map}
      aria-busy={loading || undefined}
      className={classes("metro-map", `metro-map--${platform}`, className)}
      style={rootStyle}
      data-status={status}
      data-color-scheme={scheme}
    >
      <div
        key={attempt}
        ref={setCanvasHost}
        className="metro-map-canvas"
        dir="ltr"
        hidden={unavailable}
        onKeyDownCapture={onCanvasKeyDown}
      />
      {interactive && (
        <p id={helpId} className="metro-visually-hidden">
          {labels.keyboardHelp}
        </p>
      )}
      <MapContext value={context}>
        {status === "ready" && <div className="metro-map-overlay">{children}</div>}
        {unavailable && (
          <div className="metro-map-message" role="alert">
            <Icon name="map" />
            <Text as="p" textStyle="subtitle">
              {labels.unavailableTitle}
            </Text>
            <Text as="p" textStyle="body" muted>
              {status === "unsupported" ? labels.unsupportedMessage : labels.errorMessage}
            </Text>
            {status === "error" && <Button onClick={retry}>{labels.retry}</Button>}
          </div>
        )}
        {unavailable && children !== undefined && (
          <ul className="metro-map-places" aria-label={labels.places}>
            {children}
          </ul>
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
