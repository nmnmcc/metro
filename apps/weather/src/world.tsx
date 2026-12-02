import { Page, useMediaQuery, useMetroPlatform } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import { cities, regionById, regions } from "./cities.js";
import type { City } from "./cities.js";
import { conditionName, observe } from "./forecast.js";
import { WeatherGlyph } from "./glyphs.js";
import { usePreferences } from "./preferences.js";
import { RouteLink } from "./route-link.js";
import { goBack } from "./routes.js";
import type { Route } from "./routes.js";
import { temp } from "./units.js";
import { TemperatureLegend, WeatherMap, inside, place, worldBounds } from "./weather-map.js";

/** Cities shown on the world overview: a few per region so labels stay apart. */
const overview = new Set([
  "seattle",
  "new-york",
  "denver",
  "mexico-city",
  "anchorage",
  "miami",
  "honolulu",
  "lima",
  "rio",
  "buenos-aires",
  "london",
  "moscow",
  "madrid",
  "reykjavik",
  "cairo",
  "lagos",
  "nairobi",
  "cape-town",
  "dubai",
  "delhi",
  "beijing",
  "tokyo",
  "bangkok",
  "singapore",
  "sydney",
  "perth",
  "auckland",
]);

// Place closely spaced city labels on opposite sides of their map anchors.
const westLabels = new Set(["vancouver", "denver", "chicago"]);

function Marker({ city, now, region }: { city: City; now: number; region: boolean }): ReactElement {
  const { unit } = usePreferences();
  const observation = observe(city, now);
  const bounds = region ? (regionById(city.region)?.bounds ?? worldBounds) : worldBounds;
  return (
    <RouteLink
      to={{ name: "place", id: city.id }}
      className="wx-marker"
      data-align={region ? (westLabels.has(city.id) ? "west" : "east") : undefined}
      style={place(bounds, city.lon, city.lat)}
      aria-label={`${city.name}, ${temp(observation.temperature, unit)}${unit}, ${conditionName(observation.condition, observation.night)}`}
      title={city.name}
    >
      <WeatherGlyph condition={observation.condition} night={observation.night} className="wx-marker-glyph" />
      <span className="wx-marker-temp">{temp(observation.temperature, unit)}</span>
      {region && <span className="wx-marker-name">{city.name}</span>}
    </RouteLink>
  );
}

function CityList({ list, now }: { list: readonly City[]; now: number }): ReactElement {
  const { unit } = usePreferences();
  return (
    <ul className="wx-world-list">
      {list.map((city) => {
        const observation = observe(city, now);
        return (
          <li key={city.id}>
            <RouteLink to={{ name: "place", id: city.id }} className="wx-world-row metro-press">
              <WeatherGlyph condition={observation.condition} night={observation.night} className="wx-row-glyph" />
              <span className="wx-world-name">{city.name}</span>
              <span className="wx-world-temp">{temp(observation.temperature, unit)}</span>
              <span className="wx-world-condition">{conditionName(observation.condition, observation.night)}</span>
            </RouteLink>
          </li>
        );
      })}
    </ul>
  );
}

/** A temperature map of the world. Pick a region to see its cities, then a city to see its forecast. */
export function WorldPage({ now, route }: { now: number; route: Extract<Route, { name: "world" }> }): ReactElement {
  const { unit } = usePreferences();
  const phone = useMetroPlatform() === "phone";
  const narrow = useMediaQuery("(width < 48em)") || phone;
  const region = route.region ? regionById(route.region) : undefined;
  const bounds = region?.bounds ?? worldBounds;
  const shown = region
    ? cities.filter((city) => city.region === region.id && inside(bounds, city))
    : cities.filter((city) => overview.has(city.id));
  const title = region?.name ?? "World Weather";

  return (
    <Page
      title={title}
      appTitle="WEATHER"
      back={region ? { label: "Back", onBack: () => goBack(route) } : undefined}
      className="wx-page wx-world-page"
    >
      <title>{`${title} - Weather`}</title>
      {narrow ? (
        region ? (
          <CityList list={shown} now={now} />
        ) : (
          <ul className="wx-world-list">
            {regions.map((entry) => (
              <li key={entry.id}>
                <RouteLink
                  to={{ name: "world", region: entry.id }}
                  className="wx-world-row wx-world-row--region metro-press"
                >
                  <span className="wx-world-name">{entry.name}</span>
                </RouteLink>
              </li>
            ))}
          </ul>
        )
      ) : (
        <div className="wx-world">
          <WeatherMap
            layer="temperature"
            bounds={bounds}
            now={now}
            className="wx-world-map"
            label={`Temperature map of ${region ? region.name : "the world"}`}
          >
            {!region &&
              regions.map((entry) => (
                <RouteLink
                  key={entry.id}
                  to={{ name: "world", region: entry.id }}
                  className="wx-region-label"
                  style={place(bounds, entry.label[0], entry.label[1])}
                >
                  {entry.name}
                </RouteLink>
              ))}
            {shown.map((city) => (
              <Marker key={city.id} city={city} now={now} region={region !== undefined} />
            ))}
          </WeatherMap>
          <TemperatureLegend unit={unit} />
        </div>
      )}
    </Page>
  );
}
