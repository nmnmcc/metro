import { HubSection, RouterLink } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import { climates } from "../data/climate.js";
import type { Destination } from "../data/destinations.js";
import { photoCaption } from "../data/photos.js";
import { placeKinds, placesFor } from "../data/places.js";
import { MapArt } from "./map-art.js";
import { Photo } from "./tiles.js";
import { WeatherChart } from "./weather-chart.js";

export function PhotosPreview({ destination }: { destination: Destination }): ReactElement {
  const { id } = destination;
  return (
    <HubSection
      header="Photos"
      value="photos"
      className="travel-section"
      headerLink={<RouterLink to="/destination/$id/photos" params={{ id }} data-metro-focus="photos-header" />}
    >
      <div className="travel-tile-grid travel-photo-mosaic">
        {destination.gallery.slice(0, 7).map((picture, index) => (
          <RouterLink
            key={`${picture.key}-${picture.focus ?? ""}-${String(index)}`}
            to="/destination/$id/viewer"
            params={{ id }}
            search={{ photo: index }}
            className="travel-tile travel-photo-tile"
            tilt
            aria-label={`Photo ${index + 1}: ${photoCaption(picture.key)}`}
            data-metro-focus={`photo-${index}`}
          >
            <Photo picture={picture} />
          </RouterLink>
        ))}
      </div>
    </HubSection>
  );
}

export function MapSection({ destination }: { destination: Destination }): ReactElement {
  const allPlaces = placeKinds.flatMap(({ kind }) => placesFor(destination, kind).slice(0, 4));
  return (
    <HubSection header="Map" value="map" className="travel-section travel-map-section">
      <MapArt destination={destination} places={allPlaces} />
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
