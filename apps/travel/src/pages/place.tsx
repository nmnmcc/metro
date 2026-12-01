import { Rating, RouterLink } from "@nmnmcc/metro";
import { useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { PageBar } from "../bars.js";
import { MapArt } from "../components/map-art.js";
import { Photo, PriceLevel } from "../components/tiles.js";
import { findDestination } from "../data/destinations.js";
import { isPlaceKind, placeKinds, placesFor } from "../data/places.js";
import { formatDistance, formatMoney, usePreferences } from "../preferences.js";
import { NotFoundPage, TravelPage } from "./common.js";

export function PlacePage(): ReactElement {
  const { id, kind, place: placeId } = useParams({ from: "/destination/$id/$kind/$place" });
  const preferences = usePreferences();
  const destination = findDestination(id);
  if (!destination || !isPlaceKind(kind)) return <NotFoundPage />;
  const place = placesFor(destination, kind).find((item) => item.id === placeId);
  if (!place) return <NotFoundPage />;
  const singular = placeKinds.find((item) => item.kind === kind)?.singular ?? "";
  return (
    <TravelPage title={place.name} documentTitle={place.name} className="travel-place-page">
      <div className="travel-place">
        <Photo picture={place.picture} eager className="travel-place-photo" alt={`${place.name}, ${place.category}`} />
        <div className="travel-place-info">
          <p className="travel-place-category">{`${singular} · ${place.category}`}</p>
          <div className="travel-place-rating">
            <Rating readOnly average={place.rating} getAverageLabel={(value) => `Rated ${value} out of 5`} />
            <span>{`${place.rating.toFixed(1)} · ${place.reviews.toLocaleString("en-US")} reviews`}</span>
          </div>
          <p className="travel-place-price">
            {kind === "hotels" ? (
              <>
                <span className="travel-place-nightly">{formatMoney(place.nightly, preferences)}</span>
                {" average per night"}
              </>
            ) : (
              <PriceLevel level={place.price} />
            )}
          </p>
          <p className="travel-place-description">{place.description}</p>
          <dl className="travel-facts">
            <div>
              <dt>Address</dt>
              <dd>{place.address}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>
                <a href={`tel:${place.phone.replaceAll(" ", "")}`}>{place.phone}</a>
              </dd>
            </div>
            <div>
              <dt>{kind === "hotels" ? "Check-in" : "Hours"}</dt>
              <dd>{place.hours}</dd>
            </div>
            <div>
              <dt>From the center</dt>
              <dd>{formatDistance(place.distance, preferences)}</dd>
            </div>
          </dl>
          <RouterLink to="/destination/$id" params={{ id }} className="travel-place-parent">
            {`More about ${destination.name}`}
          </RouterLink>
        </div>
        <div className="travel-place-map">
          <MapArt destination={destination} places={[place]} compact />
        </div>
      </div>
      <PageBar />
    </TravelPage>
  );
}
