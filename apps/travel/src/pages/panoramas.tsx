import { PanRegion, RouterLink } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import { PageBar } from "../bars.js";
import { Photo, TileLabel } from "../components/tiles.js";
import { panoramas } from "../data/content.js";
import { findDestination } from "../data/destinations.js";
import { TravelPage } from "./common.js";

export function PanoramasPage(): ReactElement {
  return (
    <TravelPage title="Panoramas" documentTitle="Panoramas" axis="responsive" className="travel-panoramas">
      <PanRegion label="All panoramas" contentClassName="travel-panoramas-row">
        <div className="travel-tile-grid travel-panorama-grid travel-panorama-grid--all">
          {panoramas.map((shot) => {
            const destination = findDestination(shot.destinationId);
            return (
              <RouterLink
                key={shot.id}
                to="/panorama/$id"
                params={{ id: shot.id }}
                className="travel-tile travel-panorama-tile"
                tilt
                data-metro-focus={`panorama-${shot.id}`}
                data-metro-anchor={`panorama-${shot.id}`}
              >
                <Photo picture={shot.picture} />
                <span className="travel-panorama-badge" aria-hidden="true">
                  360°
                </span>
                <TileLabel
                  title={destination ? `${destination.name}, ${destination.country}` : shot.title}
                  subtitle={shot.title}
                />
              </RouterLink>
            );
          })}
        </div>
      </PanRegion>
      <PageBar />
    </TravelPage>
  );
}
