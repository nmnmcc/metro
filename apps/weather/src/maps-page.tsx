import { Page, Slider, usePrefersReducedMotion } from "@nmnmcc/metro";
import { RiPauseFill, RiPlayFill } from "@remixicon/react";
import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import { cityOrDefault } from "./cities.js";
import { localTime } from "./forecast.js";
import { usePreferences } from "./preferences.js";
import { RouteLink } from "./route-link.js";
import { goBack, mapLayers } from "./routes.js";
import type { Route } from "./routes.js";
import { clock } from "./units.js";
import { TemperatureLegend, WeatherMap, boundsAround, place } from "./weather-map.js";

const frames = 6;
const frameInterval = 30 * 60_000;

function frameTime(now: number, frame: number): number {
  return now - (frames - 1 - frame) * frameInterval;
}

/** One map layer at a time around a place, with an animation loop for the moving layers. */
export function MapsPage({ now, route }: { now: number; route: Extract<Route, { name: "maps" }> }): ReactElement {
  const city = cityOrDefault(route.id);
  const { unit } = usePreferences();
  const reduced = usePrefersReducedMotion();
  const animated = route.layer !== "temperature";
  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(frames - 1);
  const layer = mapLayers.find((entry) => entry.id === route.layer) ?? mapLayers[0];
  const bounds = boundsAround(city, 44);
  const displayedFrame = animated ? frame : frames - 1;
  const displayedTime = frameTime(now, displayedFrame);
  const time = localTime(city, displayedTime);
  const running = playing && animated && !reduced;

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setFrame((current) => (current + 1) % frames), 700);
    return () => window.clearInterval(timer);
  }, [running]);

  return (
    <Page
      title={`${city.name} Maps`}
      appTitle="WEATHER"
      back={{ label: "Back", onBack: () => goBack(route) }}
      className="wx-page wx-maps-page"
    >
      <title>{`${layer?.name ?? "Maps"} - ${city.name} - Weather`}</title>
      <div className="wx-maps-layout">
        <nav aria-label="Map type" className="wx-map-types">
          <ul>
            {mapLayers.map((entry) => (
              <li key={entry.id}>
                <RouteLink
                  to={{ name: "maps", id: city.id, layer: entry.id }}
                  replace
                  className="wx-map-type metro-press"
                  aria-current={entry.id === route.layer ? "page" : undefined}
                >
                  {entry.name}
                </RouteLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="wx-map-view">
          <div className="wx-map-stage">
            <WeatherMap
              layer={route.layer}
              bounds={bounds}
              now={displayedTime}
              frame={displayedFrame - (frames - 1)}
              className="wx-map-large"
              label={`${layer?.name ?? "Weather"} map around ${city.name} at ${clock(time.date)}`}
            >
              <span className="wx-map-pin wx-map-pin--label" style={place(bounds, city.lon, city.lat)}>
                <span>{city.name}</span>
              </span>
            </WeatherMap>
          </div>
          {animated ? (
            <div className="wx-map-timeline">
              <button
                type="button"
                className="wx-round metro-target"
                aria-label={running ? "Pause" : "Play"}
                title={running ? "Pause" : "Play"}
                disabled={reduced}
                onClick={() => setPlaying((current) => !current)}
              >
                {running ? <RiPauseFill aria-hidden="true" /> : <RiPlayFill aria-hidden="true" />}
              </button>
              <Slider
                className="wx-map-range"
                label={<span className="metro-visually-hidden">Map time</span>}
                min={0}
                max={frames - 1}
                value={frame}
                formatValue={(value) =>
                  value === frames - 1 ? "Now" : clock(localTime(city, frameTime(now, value)).date)
                }
                onValueChange={(value) => {
                  setPlaying(false);
                  setFrame(value);
                }}
              />
              <span className="wx-map-time" aria-hidden="true">
                {frame === frames - 1 ? "Now" : clock(time.date)}
              </span>
            </div>
          ) : (
            <TemperatureLegend unit={unit} />
          )}
        </div>
      </div>
    </Page>
  );
}
