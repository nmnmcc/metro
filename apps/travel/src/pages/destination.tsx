import { Hub, HubHero, HubSection, RouterLink } from "@nmnmcc/metro";
import { useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { DestinationCommands } from "../components/destination-commands.js";
import { GuidePreview, MapSection } from "../components/destination-sections.js";
import { PlaceTile, Photo, TileLabel } from "../components/tiles.js";
import { panoramasFor } from "../data/content.js";
import { currencyLabel, findDestination, photoCaptions, regionName } from "../data/destinations.js";
import { placeKinds, placesFor } from "../data/places.js";
import { NotFoundPage, TravelPage } from "./common.js";

export function DestinationPage(): ReactElement {
  const { id } = useParams({ from: "/destination/$id" });
  const destination = findDestination(id);
  if (!destination) return <NotFoundPage />;
  return (
    <TravelPage
      title={destination.name}
      documentTitle={destination.name}
      axis="responsive"
      className="travel-destination"
    >
      <Hub label={`${destination.name} guide`} className="travel-hero-hub">
        <HubHero label={`${destination.name} photo`} value="hero" className="travel-hero">
          <div className="metro-on-media travel-hero-cycle">
            <Photo picture={destination.picture} eager className="travel-hero-photo" active />
            <div className="travel-hero-caption travel-hero-caption--destination">
              <p className="travel-hero-country">{`${destination.country} · ${regionName(destination.region)}`}</p>
              <p className="travel-hero-tagline">{destination.tagline}</p>
            </div>
          </div>
        </HubHero>
        <HubSection header="Overview" value="overview" className="travel-section travel-overview">
          <p className="travel-overview-text">{destination.overview}</p>
          <dl className="travel-facts">
            <div>
              <dt>Country</dt>
              <dd>{destination.country}</dd>
            </div>
            <div>
              <dt>Language</dt>
              <dd>{destination.language}</dd>
            </div>
            <div>
              <dt>Currency</dt>
              <dd>{currencyLabel(destination.currency)}</dd>
            </div>
            <div>
              <dt>Best time to visit</dt>
              <dd>{destination.bestTime}</dd>
            </div>
          </dl>
        </HubSection>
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
                aria-label={`Photo ${index + 1}: ${photoCaptions[index % photoCaptions.length] ?? ""}`}
                data-metro-focus={`photo-${index}`}
              >
                <Photo picture={picture} />
              </RouterLink>
            ))}
          </div>
        </HubSection>
        <HubSection header="Panoramas" value="panoramas" className="travel-section">
          <div className="travel-tile-grid travel-panorama-grid travel-panorama-grid--narrow">
            {panoramasFor(id).map((shot) => (
              <RouterLink
                key={shot.id}
                to="/panorama/$id"
                params={{ id: shot.id }}
                className="travel-tile travel-panorama-tile"
                tilt
                data-metro-focus={`panorama-${shot.id}`}
              >
                <Photo picture={shot.picture} />
                <span className="travel-panorama-badge" aria-hidden="true">
                  360°
                </span>
                <TileLabel title={shot.title} />
              </RouterLink>
            ))}
          </div>
        </HubSection>
        {placeKinds.map(({ kind, title }) => (
          <HubSection
            key={kind}
            header={title}
            value={kind}
            className="travel-section"
            headerLink={
              <RouterLink to="/destination/$id/$kind" params={{ id, kind }} data-metro-focus={`${kind}-header`} />
            }
          >
            <div className="travel-tile-grid travel-place-grid">
              {placesFor(destination, kind)
                .slice(0, 6)
                .map((place) => (
                  <PlaceTile key={place.id} destination={destination} place={place} />
                ))}
            </div>
          </HubSection>
        ))}
        <MapSection destination={destination} />
        <GuidePreview destination={destination} />
      </Hub>
      <DestinationCommands destination={destination} />
    </TravelPage>
  );
}
