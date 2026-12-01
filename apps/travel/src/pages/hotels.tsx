import { Button, Combobox, DateRangePicker, ProgressBar, RatingDisplay, RouterLink, Select } from "@nmnmcc/metro";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { ReactElement, SubmitEvent } from "react";

import { PageBar } from "../bars.js";
import { Photo } from "../components/tiles.js";
import { destinations } from "../data/destinations.js";
import type { Destination } from "../data/destinations.js";
import { placesFor } from "../data/places.js";
import { formatDistance, formatMoney, usePreferences } from "../preferences.js";
import { EmptyState, TravelPage, field } from "./common.js";

type HotelSort = "recommended" | "price" | "rating" | "distance";

export interface HotelSearch {
  where?: string;
  checkin?: string;
  checkout?: string;
  guests?: number;
  rooms?: number;
  stars?: number | undefined;
  sort?: HotelSort | undefined;
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/u;
const hotelSorts: readonly { value: HotelSort; label: string }[] = [
  { value: "recommended", label: "Recommended" },
  { value: "price", label: "Price (low to high)" },
  { value: "rating", label: "Guest rating" },
  { value: "distance", label: "Distance from center" },
];

export function validateHotelSearch(search: Record<string, unknown>): HotelSearch {
  const result: HotelSearch = {};
  const where = search["where"];
  if (typeof where === "string" && destinations.some((item) => item.id === where)) result.where = where;
  for (const key of ["checkin", "checkout"] as const) {
    const value = search[key];
    if (typeof value === "string" && isoDate.test(value)) result[key] = value;
  }
  for (const key of ["guests", "rooms", "stars"] as const) {
    const value = Number(search[key]);
    if (Number.isInteger(value) && value >= 1 && value <= 9) result[key] = value;
  }
  const sort = hotelSorts.find((item) => item.value === search["sort"]);
  if (sort) result.sort = sort.value;
  return result;
}

function findPlace(text: string): Destination | undefined {
  const query = text.trim().toLowerCase();
  return destinations.find(
    (item) => item.name.toLowerCase() === query || `${item.name}, ${item.country}`.toLowerCase() === query,
  );
}

function nights(checkin: string | undefined, checkout: string | undefined): number {
  if (!checkin || !checkout) return 1;
  const days = Math.round((Date.parse(checkout) - Date.parse(checkin)) / 86400000);
  return Math.max(1, days);
}

function Results({ search, destination }: { search: HotelSearch; destination: Destination }): ReactElement {
  const navigate = useNavigate({ from: "/hotels" });
  const preferences = usePreferences();
  const key = JSON.stringify([search.where, search.checkin, search.checkout, search.guests, search.rooms]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setLoadedKey(key), 600);
    return () => window.clearTimeout(timer);
  }, [key]);
  if (loadedKey !== key) {
    return (
      <div className="travel-results-status">
        <output>{`Finding hotels in ${destination.name}…`}</output>
        <ProgressBar indeterminate aria-label="Finding hotels" />
      </div>
    );
  }
  const stay = nights(search.checkin, search.checkout);
  const rooms = search.rooms ?? 1;
  const minimum = search.stars ?? 0;
  const sort = search.sort ?? "recommended";
  const hotels = placesFor(destination, "hotels")
    .filter((hotel) => hotel.rating >= minimum)
    .toSorted((a, b) =>
      sort === "price"
        ? a.nightly - b.nightly
        : sort === "rating"
          ? b.rating - a.rating
          : sort === "distance"
            ? a.distance - b.distance
            : b.rating * 100 - b.nightly / 4 - (a.rating * 100 - a.nightly / 4),
    );
  const update = (change: Partial<HotelSearch>): void =>
    void navigate({ search: (previous) => ({ ...previous, ...change }), replace: true });
  return (
    <section className="travel-results" aria-labelledby="hotel-results-title">
      <h2 id="hotel-results-title" className="travel-results-title">
        {`Hotels in ${destination.name}`}
      </h2>
      <div className="travel-results-filters">
        <Select
          label="Guest rating"
          value={String(minimum)}
          onValueChange={(value) => update({ stars: Number(value) || undefined })}
          options={[
            { value: "0", label: "Any rating" },
            { value: "3", label: "3 stars and up" },
            { value: "4", label: "4 stars and up" },
            { value: "5", label: "5 stars" },
          ]}
        />
        <Select
          label="Sort by"
          value={sort}
          onValueChange={(value) => update({ sort: hotelSorts.find((item) => item.value === value)?.value })}
          options={hotelSorts}
        />
      </div>
      <output className="travel-results-summary">
        {`${hotels.length} ${hotels.length === 1 ? "hotel" : "hotels"} · ${stay} ${stay === 1 ? "night" : "nights"} · ${rooms} ${rooms === 1 ? "room" : "rooms"}`}
      </output>
      {hotels.length === 0 ? (
        <EmptyState>
          <p>No hotels match this rating. Try a lower rating.</p>
        </EmptyState>
      ) : (
        <ul className="travel-hotel-list">
          {hotels.map((hotel) => (
            <li key={hotel.id}>
              <RouterLink
                to="/destination/$id/$kind/$place"
                params={{ id: destination.id, kind: "hotels", place: hotel.id }}
                className="travel-hotel-result"
                data-metro-focus={`hotel-${hotel.id}`}
              >
                <Photo picture={hotel.picture} />
                <span className="travel-hotel-result-text">
                  <span className="travel-hotel-result-name">{hotel.name}</span>
                  <RatingDisplay
                    value={hotel.rating}
                    count={`${hotel.reviews.toLocaleString("en-US")} reviews`}
                    className="travel-stars"
                  />
                  <span className="travel-hotel-result-meta">
                    {`${hotel.category} · ${formatDistance(hotel.distance, preferences)} from center`}
                  </span>
                </span>
                <span className="travel-hotel-result-price">
                  <span className="travel-hotel-result-nightly">{formatMoney(hotel.nightly, preferences)}</span>
                  <span className="travel-hotel-result-total">
                    {`${formatMoney(hotel.nightly * stay * rooms, preferences)} total`}
                  </span>
                </span>
              </RouterLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function HotelsPage(): ReactElement {
  const search = useSearch({ from: "/hotels" });
  const navigate = useNavigate({ from: "/hotels" });
  const current = destinations.find((item) => item.id === search.where);
  const [where, setWhere] = useState(current ? `${current.name}, ${current.country}` : "");
  const [error, setError] = useState<string | undefined>();
  const query = where.trim().toLowerCase();
  const suggestions = query
    ? destinations.filter(
        (item) => item.name.toLowerCase().includes(query) || item.country.toLowerCase().startsWith(query),
      )
    : [];

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const destination = findPlace(where) ?? suggestions[0];
    if (!destination) {
      setError("Pick a destination from the list.");
      return;
    }
    setError(undefined);
    setWhere(`${destination.name}, ${destination.country}`);
    const data = new FormData(event.currentTarget);
    const checkin = field(data, "checkin");
    const checkout = field(data, "checkout");
    void navigate({
      search: {
        where: destination.id,
        guests: Number(data.get("guests") ?? 2) || 2,
        rooms: Number(data.get("rooms") ?? 1) || 1,
        ...(isoDate.test(checkin) ? { checkin } : {}),
        ...(isoDate.test(checkout) ? { checkout } : {}),
      },
    });
  }

  return (
    <TravelPage title="Hotels" documentTitle="Hotels" className="travel-search-page">
      <form className="travel-search-form" onSubmit={submit} noValidate aria-label="Search hotels">
        <div className="travel-search-fields">
          <Combobox<Destination>
            label="Destination"
            name="where"
            value={where}
            onValueChange={setWhere}
            suggestions={suggestions.slice(0, 8)}
            getSuggestionText={(item) => `${item.name}, ${item.country}`}
            getSuggestionKey={(item) => item.id}
            suggestionsLabel="Destinations"
            autoComplete="off"
            error={error}
          />
          <DateRangePicker
            aria-label="Dates"
            startLabel="Check-in"
            endLabel="Check-out"
            startName="checkin"
            endName="checkout"
            minLength={1}
            className="travel-search-dates"
          />
          <Select
            label="Guests"
            name="guests"
            defaultValue={String(search.guests ?? 2)}
            options={Array.from({ length: 8 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))}
          />
          <Select
            label="Rooms"
            name="rooms"
            defaultValue={String(search.rooms ?? 1)}
            options={Array.from({ length: 4 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))}
          />
        </div>
        <Button type="submit" variant="accent" className="travel-search-submit">
          Search hotels
        </Button>
      </form>
      {current ? (
        <Results search={search} destination={current} />
      ) : (
        <EmptyState>
          <p>Choose a destination and dates to compare hotels, guesthouses and resorts.</p>
        </EmptyState>
      )}
      <PageBar />
    </TravelPage>
  );
}
