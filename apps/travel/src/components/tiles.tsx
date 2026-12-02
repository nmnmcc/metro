import { RatingDisplay, RouterLink, classes } from "@nmnmcc/metro";
import type { ReactElement, ReactNode } from "react";

import type { Destination } from "../data/destinations.js";
import type { Picture } from "../data/photos.js";
import { photoUrl } from "../data/photos.js";
import type { Place } from "../data/places.js";
import { formatMoney, usePreferences } from "../preferences.js";

export function Photo({
  picture,
  className,
  eager = false,
  alt = "",
  active,
}: {
  picture: Picture;
  className?: string;
  eager?: boolean;
  alt?: string;
  /** Marks the visible photo of a set that cross-fades. */
  active?: boolean;
}): ReactElement {
  return (
    <img
      className={classes("travel-photo", className)}
      src={photoUrl(picture.key)}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      data-active={active ? "" : undefined}
      style={picture.focus ? { objectPosition: picture.focus } : undefined}
    />
  );
}

/** The text band at the bottom of a photo tile, in the media palette so it reads over any picture. */
export function TileLabel({ title, subtitle }: { title: ReactNode; subtitle?: ReactNode }): ReactElement {
  return (
    <span className="metro-on-media travel-tile-label">
      <span className="travel-tile-title">{title}</span>
      {subtitle && <span className="travel-tile-subtitle">{subtitle}</span>}
    </span>
  );
}

export function DestinationTile({
  destination,
  className,
  size = "normal",
  focusKey = `destination-${destination.id}`,
}: {
  destination: Destination;
  className?: string;
  size?: "normal" | "large";
  focusKey?: string;
}): ReactElement {
  return (
    <RouterLink
      to="/destination/$id"
      params={{ id: destination.id }}
      className={classes("travel-tile", "travel-destination-tile", size === "large" && "travel-tile--large", className)}
      tilt
      data-metro-focus={focusKey}
      data-metro-anchor={focusKey}
    >
      <Photo picture={destination.picture} />
      <TileLabel title={destination.name} subtitle={destination.country} />
    </RouterLink>
  );
}

export function PriceLevel({ level }: { level: number }): ReactElement {
  return (
    <span className="travel-price-level">
      <span aria-hidden="true">
        {"$".repeat(level)}
        <span className="travel-price-level-rest">{"$".repeat(4 - level)}</span>
      </span>
      <span className="metro-visually-hidden">{`Price level ${level} of 4`}</span>
    </span>
  );
}

export function PlaceTile({ destination, place }: { destination: Destination; place: Place }): ReactElement {
  const preferences = usePreferences();
  return (
    <RouterLink
      to="/destination/$id/$kind/$place"
      params={{ id: destination.id, kind: place.kind, place: place.id }}
      className="travel-tile travel-place-tile"
      tilt
      data-metro-focus={`place-${place.kind}-${place.id}`}
    >
      <Photo picture={place.picture} />
      <span className="travel-place-tile-text">
        <span className="travel-place-tile-name">{place.name}</span>
        <span className="travel-place-tile-meta">
          <RatingDisplay value={place.rating} className="travel-stars" />
          {place.kind === "hotels" ? (
            <span className="travel-place-tile-price">{`${formatMoney(place.nightly, preferences)}/night`}</span>
          ) : (
            <PriceLevel level={place.price} />
          )}
        </span>
        <span className="travel-place-tile-category">{place.category}</span>
      </span>
    </RouterLink>
  );
}
