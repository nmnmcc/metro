import { PanRegion, RouterLink, useBackAction } from "@nmnmcc/metro";
import { useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { PageBar } from "../bars.js";
import { Photo } from "../components/tiles.js";
import { findDestination } from "../data/destinations.js";
import { photoCaption } from "../data/photos.js";
import { NotFoundPage, TravelPage } from "./common.js";

export function PhotosPage(): ReactElement {
  const { id } = useParams({ from: "/destination/$id/photos" });
  const back = useBackAction();
  const destination = findDestination(id);
  if (!destination) return <NotFoundPage />;
  return (
    <TravelPage
      title={`${destination.name} photos`}
      documentTitle={`${destination.name} photos`}
      axis="responsive"
      className="travel-photos-page"
      utilities={
        !back && (
          <RouterLink to="/destination/$id" params={{ id }} className="metro-target">
            {`Explore ${destination.name}`}
          </RouterLink>
        )
      }
    >
      <PanRegion label={`Photos of ${destination.name}`} contentClassName="travel-photos-row">
        <div className="travel-tile-grid travel-photo-wall">
          {destination.gallery.map((picture, index) => (
            <RouterLink
              key={`${picture.key}-${picture.focus ?? ""}-${String(index)}`}
              to="/destination/$id/viewer"
              params={{ id }}
              search={{ photo: index }}
              className="travel-tile travel-photo-tile"
              tilt
              aria-label={`Photo ${index + 1} of ${destination.gallery.length}: ${photoCaption(picture.key)}`}
              data-metro-focus={`photo-${index}`}
              data-metro-anchor={`photo-${index}`}
            >
              <Photo picture={picture} />
            </RouterLink>
          ))}
        </div>
      </PanRegion>
      <PageBar />
    </TravelPage>
  );
}
