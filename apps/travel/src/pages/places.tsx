import { PanRegion } from "@nmnmcc/metro";
import { useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { PageBar } from "../bars.js";
import { PlaceTile } from "../components/tiles.js";
import { findDestination } from "../data/destinations.js";
import { isPlaceKind, kindTitle, placesFor } from "../data/places.js";
import { NotFoundPage, TravelPage } from "./common.js";

export function PlacesPage(): ReactElement {
  const { id, kind } = useParams({ from: "/destination/$id/$kind" });
  const destination = findDestination(id);
  if (!destination || !isPlaceKind(kind)) return <NotFoundPage />;
  const title = `${destination.name} ${kindTitle(kind).toLowerCase()}`;
  return (
    <TravelPage title={title} documentTitle={title} axis="responsive" className="travel-places-page">
      <PanRegion label={title} contentClassName="travel-places-row">
        <div className="travel-tile-grid travel-place-grid travel-place-grid--all">
          {placesFor(destination, kind).map((place) => (
            <PlaceTile key={place.id} destination={destination} place={place} />
          ))}
        </div>
      </PanRegion>
      <PageBar />
    </TravelPage>
  );
}
