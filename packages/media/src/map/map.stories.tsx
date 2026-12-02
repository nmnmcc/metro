/// <reference types="vite/client" />
import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { StyleSpecification } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { useRef, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { MapPin } from "./map-pin.js";
import { MapArea, MapLine } from "./map-shapes.js";
import { MapUserLocation } from "./map-user-location.js";
import { Map } from "./map.js";
import type { MapHandle, MapProps } from "./map.js";

interface HarborFeature {
  type: "Feature";
  properties: Record<string, string>;
  geometry: { type: "Polygon"; coordinates: number[][][] } | { type: "LineString"; coordinates: number[][] };
}

interface HarborCollection {
  type: "FeatureCollection";
  features: HarborFeature[];
}

/*
 * A small fictional harbor drawn from inline GeoJSON, with no tiles, fonts or network requests, so the stories
 * are deterministic. Real apps pass any provider's style URL.
 */
const land: HarborCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { kind: "land" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-122.36, 47.59],
            [-122.3, 47.59],
            [-122.3, 47.63],
            [-122.345, 47.63],
            [-122.352, 47.612],
            [-122.36, 47.6],
            [-122.36, 47.59],
          ],
        ],
      },
    },
    {
      type: "Feature",
      properties: { kind: "park" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-122.325, 47.615],
            [-122.315, 47.615],
            [-122.315, 47.622],
            [-122.325, 47.622],
            [-122.325, 47.615],
          ],
        ],
      },
    },
  ],
};
const roads: HarborCollection = {
  type: "FeatureCollection",
  features: [
    [
      [-122.35, 47.595],
      [-122.305, 47.625],
    ],
    [
      [-122.345, 47.605],
      [-122.305, 47.605],
    ],
    [
      [-122.33, 47.592],
      [-122.33, 47.628],
    ],
  ].map((coordinates) => ({
    type: "Feature" as const,
    properties: {},
    geometry: { type: "LineString" as const, coordinates },
  })),
};

function harborStyle(colors: { water: string; land: string; park: string; road: string }): StyleSpecification {
  return {
    version: 8,
    sources: {
      land: { type: "geojson", data: land, attribution: "Fictional harbor" },
      roads: { type: "geojson", data: roads },
    },
    layers: [
      { id: "water", type: "background", paint: { "background-color": colors.water } },
      {
        id: "land",
        type: "fill",
        source: "land",
        filter: ["==", ["get", "kind"], "land"],
        paint: { "fill-color": colors.land },
      },
      {
        id: "park",
        type: "fill",
        source: "land",
        filter: ["==", ["get", "kind"], "park"],
        paint: { "fill-color": colors.park },
      },
      { id: "roads", type: "line", source: "roads", paint: { "line-color": colors.road, "line-width": 3 } },
    ],
  };
}

const harbor = {
  light: harborStyle({ water: "#a9c9e6", land: "#f1eee8", park: "#cfe3c3", road: "#ffffff" }),
  dark: harborStyle({ water: "#16212c", land: "#2a2a2a", park: "#24372a", road: "#4b4b4b" }),
};

const market = { latitude: 47.6097, longitude: -122.3422 };
const station = { latitude: 47.5985, longitude: -122.3295 };
const ferry = { latitude: 47.602, longitude: -122.338 };
const route = [
  market,
  { latitude: 47.605, longitude: -122.335 },
  ferry,
  { latitude: 47.6, longitude: -122.331 },
  station,
];
const district = [
  { latitude: 47.6, longitude: -122.345 },
  { latitude: 47.6, longitude: -122.335 },
  { latitude: 47.607, longitude: -122.335 },
  { latitude: 47.607, longitude: -122.345 },
];

const centerChange = fn<NonNullable<MapProps["onCenterChange"]>>();

const meta = {
  title: "Media/Map",
  component: Map,
  args: {
    label: "Harbor map",
    mapStyle: harbor,
    workerUrl,
    defaultCenter: { latitude: 47.6045, longitude: -122.336 },
    defaultZoom: 13.5,
    onCenterChange: centerChange,
    onZoomChange: fn(),
    onBearingChange: fn(),
    onMapClick: fn(),
    onLoad: fn(),
  },
  parameters: { layout: "padded" },
  render: (args) => (
    <Map {...args}>
      <MapArea path={district} label="Waterfront district" />
      <MapLine path={route} route label="Walking route from the market to the station" />
      <MapPin location={market} title="Market" onClick={fn()} />
      <MapPin location={ferry} title="Ferry terminal" />
      <MapPin location={station} title="Station" />
    </Map>
  ),
} satisfies Meta<typeof Map>;

export default meta;
type Story = StoryObj<typeof meta>;

const ready = async (canvasElement: HTMLElement): Promise<HTMLElement> => {
  const map = within(canvasElement).getByRole("group", { name: "Harbor map" });
  await waitFor(() => expect(map).toHaveAttribute("data-status", "ready"), { timeout: 15000 });
  return map;
};

/** Pins are focusable callouts; lines and areas are drawn by the engine and described for assistive technology. */
export const Default: Story = {
  play: async ({ args, canvas, canvasElement }) => {
    const map = await ready(canvasElement);
    await expect(args.onLoad).toHaveBeenCalledOnce();
    const pin = canvas.getByRole("button", { name: "Market" });
    await expect(pin).toHaveTextContent("Market");
    await expect(map).toHaveTextContent("Walking route from the market to the station");
    // Attribution stays visible.
    // The map engine fills this after it loads the data source.
    await waitFor(() => expect(canvasElement.querySelector(".maplibregl-ctrl-attrib")).toBeVisible());
    await expect(canvasElement.querySelector(".maplibregl-ctrl-attrib")).toHaveTextContent("Fictional harbor");
    // The engine draws the route and the area.
    await waitFor(() => expect(canvasElement.querySelectorAll("canvas").length).toBeGreaterThan(0));
    pin.focus();
    await expect(pin).toHaveFocus();
  },
};

/** Zoom buttons and the keyboard: +/− zoom and the arrow keys pan once the map has focus. */
export const ZoomAndPan: Story = {
  play: async ({ args, canvas, canvasElement }) => {
    await ready(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Zoom in" }));
    await waitFor(() => expect(args.onZoomChange).toHaveBeenLastCalledWith(14.5), { timeout: 5000 });
    await userEvent.click(canvas.getByRole("button", { name: "Zoom out" }));
    await waitFor(() => expect(args.onZoomChange).toHaveBeenLastCalledWith(13.5), { timeout: 5000 });

    const surface = canvas.getByRole("region", { name: "Harbor map" });
    surface.focus();
    await expect(surface).toHaveAccessibleDescription(/Arrow keys pan the map/u);
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onCenterChange).toHaveBeenCalled(), { timeout: 5000 });
    await expect(centerChange.mock.lastCall?.[0].longitude).toBeGreaterThan(-122.336);
  },
};

/** Repeated keyboard actions keep their destination while the camera is in motion. */
export const RapidCameraCommands: Story = {
  play: async ({ args, canvas, canvasElement }) => {
    await ready(canvasElement);
    const surface = canvas.getByRole("region", { name: "Harbor map" });
    const pin = canvas.getByRole("button", { name: "Market" });
    // The pin's `translate` is "<x>px <y>px"; the first length is its horizontal screen position.
    const position = () => Number(pin.style.translate.split("px")[0]);
    const start = position();
    surface.focus();
    const press = (key: string, shiftKey = false) =>
      surface.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true }));

    press("ArrowLeft");
    press("ArrowLeft");
    press("ArrowLeft");
    await waitFor(() => expect(position() - start).toBeCloseTo(300, 0), { timeout: 5000 });

    press("+");
    press("ArrowRight", true);
    press("ArrowRight", true);
    await waitFor(
      () => {
        expect(args.onZoomChange).toHaveBeenLastCalledWith(14.5);
        expect(args.onBearingChange).toHaveBeenLastCalledWith(30);
      },
      { timeout: 5000 },
    );
  },
};

/** A rotated map shows the north arrow; pressing it turns the map back to north. */
export const Rotated: Story = {
  args: { defaultBearing: 45 },
  play: async ({ args, canvas, canvasElement }) => {
    await ready(canvasElement);
    const north = canvas.getByRole("button", { name: "Reset rotation to north" });
    north.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(args.onBearingChange).toHaveBeenLastCalledWith(0), { timeout: 5000 });
    await waitFor(() =>
      expect(canvas.queryByRole("button", { name: "Reset rotation to north" })).not.toBeInTheDocument(),
    );
    await expect(canvas.getByRole("region", { name: "Harbor map" })).toHaveFocus();
  },
};

function ControlledDemo(props: MapProps) {
  const map = useRef<MapHandle>(null);
  return (
    <div className="sb-metro-stack" style={{ maxInlineSize: "50rem" }}>
      <Map {...props} ref={map}>
        <MapPin location={market} title="Market" />
        <MapPin location={station} title="Station" />
      </Map>
      <div className="sb-metro-actions">
        <Button onClick={() => map.current?.flyTo({ center: station, zoom: 15 })}>Go to the station</Button>
      </div>
    </div>
  );
}

/** The ref moves the camera; changes are reported through the change callbacks. */
export const Camera: Story = {
  render: (args) => <ControlledDemo {...args} />,
  play: async ({ args, canvas, canvasElement }) => {
    await ready(canvasElement);
    const marketPin = canvas.getByRole("button", { name: "Market" });
    marketPin.focus();
    // Programmatic movement can take a focused pin out of view while the user stays on the map.
    canvas.getByRole("button", { name: "Go to the station" }).click();
    await waitFor(() => expect(args.onZoomChange).toHaveBeenLastCalledWith(15), { timeout: 5000 });
    const center = centerChange.mock.lastCall?.[0];
    await expect(center?.latitude).toBeCloseTo(station.latitude, 4);
    await expect(center?.longitude).toBeCloseTo(station.longitude, 4);
    await expect(marketPin).toHaveAttribute("inert");
    await expect(canvas.getByRole("region", { name: "Harbor map" })).toHaveFocus();
  },
};

function ControlledLimitsDemo(args: MapProps) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="sb-metro-stack">
      <Map {...args} minZoom={expanded ? 16 : 12} maxZoom={expanded ? 20 : 14} />
      <div className="sb-metro-actions">
        <Button onClick={() => setExpanded(true)}>Expand the zoom range</Button>
      </div>
    </div>
  );
}

/** A controlled zoom remains within the current limits and takes effect if the range changes. */
export const ControlledZoomLimits: Story = {
  args: { zoom: 18 },
  render: (args) => <ControlledLimitsDemo {...args} />,
  play: async ({ args, canvas, canvasElement }) => {
    await ready(canvasElement);
    const zoomIn = canvas.getByRole("button", { name: "Zoom in" });
    await expect(zoomIn).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Expand the zoom range" }));
    await waitFor(() => expect(args.onZoomChange).toHaveBeenLastCalledWith(18));
    await expect(zoomIn).toBeEnabled();
  },
};

/** The minimum usable zoom follows the size of the actual map canvas. */
export const ViewportZoomLimit: Story = {
  args: { defaultZoom: 0.25 },
  play: async ({ canvas, canvasElement }) => {
    const map = await ready(canvasElement);
    const zoomOut = canvas.getByRole("button", { name: "Zoom out" });
    const height = map.style.blockSize;
    await expect(zoomOut).toBeEnabled();
    try {
      map.style.blockSize = "48rem";
      await waitFor(() => expect(zoomOut).toBeDisabled());
      map.style.blockSize = height;
      await waitFor(() => expect(zoomOut).toBeEnabled());
    } finally {
      map.style.blockSize = height;
    }
  },
};

/** The dark style follows the dark theme (or `colorScheme`). */
export const Dark: Story = {
  args: { colorScheme: "dark" },
  play: async ({ canvasElement }) => {
    const map = await ready(canvasElement);
    await expect(map).toHaveAttribute("data-color-scheme", "dark");
  },
};

/** WebGL 1 alone cannot draw the map. The places stay usable in the fallback list. */
export const Unsupported: Story = {
  beforeEach: () => {
    const original = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getContext");
    const getContext: unknown = original?.value;
    if (!original || typeof getContext !== "function") throw new Error("Expected HTMLCanvasElement.getContext");
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      ...original,
      value(this: HTMLCanvasElement, type: string, ...options: unknown[]): unknown {
        if (type === "webgl2") return null;
        if (type === "webgl") return { getExtension: () => null };
        return Reflect.apply(getContext, this, [type, ...options]);
      },
    });
    return () => {
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", original);
    };
  },
  play: async ({ canvas, canvasElement }) => {
    const map = within(canvasElement).getByRole("group", { name: "Harbor map" });
    await waitFor(() => expect(map).toHaveAttribute("data-status", "unsupported"));
    await expect(canvas.getByRole("alert")).toHaveTextContent("The map can't be shown");
    const places = canvas.getByRole("list", { name: "Places on this map" });
    await expect(within(places).getByRole("button", { name: /Market/u })).toBeInTheDocument();
    const placeButtons = within(places).getAllByRole("button");
    const targets = placeButtons.map((button) => button.getBoundingClientRect());
    const marketTarget = targets.at(0);
    const ferryTarget = targets.at(1);
    if (!marketTarget || !ferryTarget) throw new Error("Expected separate market and ferry targets");
    expect(targets.every((box) => box.height >= 48)).toBe(true);
    expect(ferryTarget.top - marketTarget.bottom).toBeGreaterThanOrEqual(10);
    const lastPlace = placeButtons.at(-1);
    if (!lastPlace) throw new Error("Expected the end of the places list");
    const mapHeight = map.style.blockSize;
    const minimumHeight = map.style.minBlockSize;
    map.style.minBlockSize = "0";
    map.style.blockSize = "12rem";
    try {
      expect(map.scrollHeight).toBeGreaterThan(map.clientHeight);
      expect(getComputedStyle(map).overflowY).toBe("auto");
      lastPlace.focus();
      expect(lastPlace).toHaveFocus();
      await waitFor(() => expect(map.scrollTop).toBeGreaterThan(0));
    } finally {
      map.style.blockSize = mapHeight;
      map.style.minBlockSize = minimumHeight;
      lastPlace.blur();
      map.scrollTop = 0;
    }
    await expect(places).toHaveTextContent("Walking route from the market to the station");
    await expect(canvas.queryByRole("button", { name: "Zoom in" })).not.toBeInTheDocument();
  },
};

const brokenStyle = URL.createObjectURL(new Blob(["{ not a style"], { type: "application/json" }));

/** A style that cannot load: the map reports the failure and offers Try again. */
export const StyleError: Story = {
  args: { mapStyle: brokenStyle, onError: fn() },
  play: async ({ args, canvas, canvasElement }) => {
    const map = within(canvasElement).getByRole("group", { name: "Harbor map" });
    await waitFor(() => expect(map).toHaveAttribute("data-status", "error"), { timeout: 15000 });
    await expect(args.onError).toHaveBeenCalled();
    const alert = canvas.getByRole("alert");
    await expect(alert).toHaveTextContent("The map couldn't load");
    await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(map).toHaveAttribute("data-status", "error"), { timeout: 15000 });
  },
};

function ChangingStyleDemo(args: MapProps) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="sb-metro-stack">
      <Map {...args} mapStyle={broken ? brokenStyle : (args.mapStyle ?? harbor)}>
        <MapPin location={market} title="Market" />
      </Map>
      <div className="sb-metro-actions">
        <Button onClick={() => setBroken((current) => !current)}>{broken ? "Restore style" : "Break style"}</Button>
      </div>
    </div>
  );
}

/** A replacement style can fail and recover while preserving the loaded map's camera. */
export const StyleChangeRecovery: Story = {
  args: { defaultCenter: market, onError: fn() },
  render: (args) => <ChangingStyleDemo {...args} />,
  play: async ({ args, canvas, canvasElement }) => {
    const map = await ready(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Zoom in" }));
    await waitFor(() => expect(args.onZoomChange).toHaveBeenLastCalledWith(14.5));
    canvas.getByRole("region", { name: "Harbor map" }).focus();
    canvas.getByRole("button", { name: "Break style" }).click();
    await waitFor(() => expect(map).toHaveAttribute("data-status", "error"));
    await expect(args.onError).toHaveBeenCalled();
    await expect(canvas.getByRole("list", { name: "Places on this map" })).toHaveTextContent("Market");
    await expect(map).toHaveFocus();

    await userEvent.click(canvas.getByRole("button", { name: "Restore style" }));
    await ready(canvasElement);
    await expect(args.onLoad).toHaveBeenCalledOnce();
    await expect(canvas.getByRole("button", { name: "Market" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Zoom out" }));
    await waitFor(() => expect(args.onZoomChange).toHaveBeenLastCalledWith(13.5));
  },
};

const locationCoordinates: GeolocationCoordinates = {
  latitude: ferry.latitude,
  longitude: ferry.longitude,
  accuracy: 120,
  altitude: null,
  altitudeAccuracy: null,
  heading: null,
  speed: null,
  toJSON() {
    return { latitude: ferry.latitude, longitude: ferry.longitude, accuracy: 120 };
  },
};
const locationFix: GeolocationPosition = {
  coords: locationCoordinates,
  timestamp: 0,
  toJSON() {
    return { coords: { latitude: ferry.latitude, longitude: ferry.longitude, accuracy: 120 }, timestamp: 0 };
  },
};
const locationDenied = {
  code: 1,
  message: "Denied",
  PERMISSION_DENIED: 1,
  POSITION_UNAVAILABLE: 2,
  TIMEOUT: 3,
} as GeolocationPositionError;

function installGeolocation(
  state: PermissionState,
  watchPosition: Geolocation["watchPosition"] = (success, failure) => {
    setTimeout(() => {
      if (state === "denied") failure?.(locationDenied);
      else success(locationFix);
    }, 10);
    return 1;
  },
  clearWatch: Geolocation["clearWatch"] = fn(),
): () => void {
  const geolocation = { watchPosition, clearWatch, getCurrentPosition: fn() };
  Object.defineProperty(navigator, "geolocation", { value: geolocation, configurable: true });
  Object.defineProperty(navigator, "permissions", {
    value: { query: () => Promise.resolve({ state, addEventListener: fn(), removeEventListener: fn() }) },
    configurable: true,
  });
  return () => {
    Reflect.deleteProperty(navigator, "geolocation");
    Reflect.deleteProperty(navigator, "permissions");
  };
}

/** With location permission given, the user's position shows inside its accuracy circle. */
export const UserLocation: Story = {
  beforeEach: () => installGeolocation("granted"),
  render: (args) => (
    <Map {...args}>
      <MapUserLocation />
    </Map>
  ),
  play: async ({ canvas, canvasElement }) => {
    await ready(canvasElement);
    await expect(await canvas.findByText("Your location")).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Show my location" }));
  },
};

/** Location access is off: nothing is guessed, and the map says how to turn it on. */
export const UserLocationDenied: Story = {
  beforeEach: () => installGeolocation("denied"),
  args: {
    dir: "rtl",
    labels: {
      locationDenied:
        "Location access is off. Open your browser’s settings for this site and allow location access. Check that location services are enabled on your device, then return to the map and try again.",
    },
  },
  render: (args) => (
    <Map {...args}>
      <MapUserLocation />
    </Map>
  ),
  play: async ({ canvas, canvasElement }) => {
    const map = await ready(canvasElement);
    map.style.inlineSize = "min(100%, 16rem)";
    map.style.setProperty("--metro-caption-size", "1.575rem");
    map.style.setProperty("--metro-caption-leading", "2.25rem");
    const status = canvas.getByRole("status");
    await waitFor(() => expect(status).toHaveTextContent("Location access is off"));
    const bounds = map.getBoundingClientRect();
    const statusBounds = status.getBoundingClientRect();
    const controlsBounds = canvas.getByRole("button", { name: "Zoom out" }).getBoundingClientRect();
    await expect(statusBounds.top).toBeGreaterThanOrEqual(bounds.top);
    await expect(statusBounds.bottom).toBeLessThanOrEqual(bounds.bottom);
    await expect(statusBounds.left).toBeGreaterThanOrEqual(controlsBounds.right);
    await expect(canvas.queryByText("Your location")).not.toBeInTheDocument();
  },
};

const watchPosition = fn<Geolocation["watchPosition"]>();
const clearWatch = fn<Geolocation["clearWatch"]>();
const reportPosition = fn();

function LocationLifecycleDemo(args: MapProps) {
  const [active, setActive] = useState(true);
  return (
    <div className="sb-metro-stack">
      <Map {...args}>
        <MapUserLocation active={active} onLocationChange={reportPosition} />
      </Map>
      <div className="sb-metro-actions">
        <Button onClick={() => setActive((enabled) => !enabled)}>
          {active ? "Pause tracking" : "Resume tracking"}
        </Button>
      </div>
    </div>
  );
}

/** A user can retry after denial; stopping tracking clears both the marker and the previous watch. */
export const UserLocationLifecycle: Story = {
  beforeEach: () => {
    let nextWatch = 0;
    watchPosition.mockReset().mockImplementation(() => ++nextWatch);
    clearWatch.mockClear();
    reportPosition.mockClear();
    return installGeolocation("prompt", watchPosition, clearWatch);
  },
  render: (args) => <LocationLifecycleDemo {...args} />,
  play: async ({ canvas, canvasElement }) => {
    await ready(canvasElement);
    const locate = canvas.getByRole("button", { name: "Show my location" });
    const marker = () => canvas.queryByText("Your location");
    await expect(watchPosition).not.toHaveBeenCalled();

    await userEvent.click(locate);
    await waitFor(() => expect(watchPosition).toHaveBeenCalledTimes(1));
    await expect(await canvas.findByRole("progressbar", { name: "Finding your location" })).toBeInTheDocument();
    watchPosition.mock.calls[0]?.[1]?.(locationDenied);
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("Location access is off"));
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    await expect(marker()).not.toBeInTheDocument();

    await userEvent.click(locate);
    await waitFor(() => expect(watchPosition).toHaveBeenCalledTimes(2));
    await expect(clearWatch).toHaveBeenCalledWith(1);
    watchPosition.mock.calls[1]?.[0](locationFix);
    await expect(await canvas.findByText("Your location")).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Pause tracking" }));
    await waitFor(() => expect(clearWatch).toHaveBeenLastCalledWith(2));
    await expect(locate).toBeDisabled();
    watchPosition.mock.calls[1]?.[0](locationFix);
    await expect(reportPosition).toHaveBeenCalledTimes(1);
    await expect(marker()).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole("button", { name: "Resume tracking" }));
    await expect(locate).toBeEnabled();
    await expect(watchPosition).toHaveBeenCalledTimes(2);
  },
};

/** The visible copy across the date line has a focusable pin named by its callout. */
export const PinAcrossDateLine: Story = {
  args: { defaultCenter: { latitude: 0, longitude: 179.9 }, defaultZoom: 7 },
  render: (args) => (
    <Map {...args}>
      <MapPin location={{ latitude: 0, longitude: -179.9 }}>
        <strong>Across the date line</strong>
      </MapPin>
    </Map>
  ),
  play: async ({ canvas, canvasElement }) => {
    await ready(canvasElement);
    const pin = canvas.getByRole("button", { name: "Across the date line" });
    await expect(pin).toBeVisible();
    pin.focus();
    await expect(pin).toHaveFocus();
  },
};

/** Phone metrics: pins use phone proportions. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas, canvasElement }) => {
    await ready(canvasElement);
    await expect(canvas.getByRole("button", { name: "Station" })).toBeInTheDocument();
  },
};
