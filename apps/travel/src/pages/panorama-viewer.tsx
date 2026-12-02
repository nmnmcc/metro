import { BackButton, Icon, PanoramaViewer, RouterLink } from "@nmnmcc/metro";
import { useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { PageBar } from "../bars.js";
import { panoramas } from "../data/content.js";
import { findDestination } from "../data/destinations.js";
import { photoUrl } from "../data/photos.js";
import { NotFoundPage } from "./common.js";

export function PanoramaViewerPage(): ReactElement {
  const { id } = useParams({ from: "/panorama/$id" });
  const shot = panoramas.find((item) => item.id === id);
  if (!shot) return <NotFoundPage />;
  const destination = findDestination(shot.destinationId);
  return (
    <main className="metro-on-media travel-viewer travel-viewer--panorama">
      <title>{`${shot.title} – Travel`}</title>
      <header className="travel-pano-header">
        <BackButton />
        <div className="travel-pano-details">
          <h1 className="travel-pano-title" tabIndex={-1} data-metro-page-heading="">
            {shot.title}
          </h1>
          {destination && (
            <RouterLink
              to="/destination/$id"
              params={{ id: destination.id }}
              className="metro-target travel-pano-place"
            >
              {`${destination.name}, ${destination.country}`}
              <Icon name="next" />
            </RouterLink>
          )}
        </div>
      </header>
      <PanoramaViewer src={photoUrl(shot.picture.key)} label={shot.title} className="travel-pano" />
      <PageBar />
    </main>
  );
}
