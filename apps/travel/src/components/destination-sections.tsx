import { HubSection, RouterLink } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import { climates } from "../data/climate.js";
import type { Destination } from "../data/destinations.js";
import { placeKinds, placesFor } from "../data/places.js";
import { MapArt } from "./map-art.js";
import { WeatherChart } from "./weather-chart.js";

export function MapSection({ destination }: { destination: Destination }): ReactElement {
  const allPlaces = placeKinds.flatMap(({ kind }) => placesFor(destination, kind).slice(0, 4));
  return (
    <HubSection header="Map" value="map" className="travel-section travel-map-section">
      <MapArt destination={destination} places={allPlaces} compact />
      <p className="travel-map-legend">
        <span data-kind="attractions">A Attractions</span>
        <span data-kind="hotels">H Hotels</span>
        <span data-kind="restaurants">R Restaurants</span>
      </p>
    </HubSection>
  );
}

export function GuidePreview({ destination }: { destination: Destination }): ReactElement {
  const { id } = destination;
  return (
    <HubSection
      header="Travel guide"
      value="guide"
      className="travel-section travel-guide-preview"
      headerLink={<RouterLink to="/destination/$id/guide" params={{ id }} data-metro-focus="guide-header" />}
    >
      <ul className="travel-guide-links">
        {["Overview", "History", "Getting around", "Weather", "Currency"].map((topic) => (
          <li key={topic}>
            <RouterLink
              to="/destination/$id/guide"
              params={{ id }}
              hash={topic.toLowerCase().replaceAll(" ", "-")}
              data-metro-focus={`guide-${topic}`}
            >
              {topic}
            </RouterLink>
          </li>
        ))}
      </ul>
      <WeatherChart climate={climates[destination.climate]} compact />
    </HubSection>
  );
}
