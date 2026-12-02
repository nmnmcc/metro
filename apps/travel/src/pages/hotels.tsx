import { Button, Combobox, DateRangePicker, RatingDisplay, RouterLink, Select } from "@nmnmcc/metro";
import type { DateRangeValue } from "@nmnmcc/metro";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactElement, SubmitEvent } from "react";

import { PageBar } from "../bars.js";
import { Photo } from "../components/tiles.js";
import { destinations, findDestination } from "../data/destinations.js";
import type { Destination } from "../data/destinations.js";
import { placesFor } from "../data/places.js";
import { searchCount, searchDate, searchDates } from "../data/search.js";
import { formatDistance, formatMoney, usePreferences } from "../preferences.js";
import { EmptyState, TravelPage, field } from "./common.js";

type HotelSort = "recommended" | "price" | "rating" | "distance";

export interface HotelSearch {
  where?: string | undefined;
  checkin?: string | undefined;
  checkout?: string | undefined;
  guests?: number | undefined;
  rooms?: number | undefined;
  stars?: number | undefined;
  sort?: HotelSort | undefined;
}

const maxGuests = 8;
const maxRooms = 4;
const hotelRatings = [
  { value: "0", label: "Any rating" },
  { value: "3", label: "3 stars and up" },
  { value: "4", label: "4 stars and up" },
  { value: "5", label: "5 stars" },
] as const;
const hotelSorts: readonly { value: HotelSort; label: string }[] = [
  { value: "recommended", label: "Recommended" },
  { value: "price", label: "Price (low to high)" },
  { value: "rating", label: "Guest rating" },
  { value: "distance", label: "Distance from center" },
];

export function validateHotelSearch(search: Record<string, unknown>): HotelSearch {
  const where = search["where"];
  const checkin = searchDate(search["checkin"])?.toString();
  const checkout = searchDate(search["checkout"])?.toString();
  const stars = searchCount(search["stars"], 5);
  // The router merges validation into the URL input, so invalid fields need an explicit replacement.
  return {
    where: typeof where === "string" ? findDestination(where)?.id : undefined,
    checkin,
    checkout: checkin && checkout && checkout > checkin ? checkout : undefined,
    guests: searchCount(search["guests"], maxGuests),
    rooms: searchCount(search["rooms"], maxRooms),
    stars: hotelRatings.some(({ value }) => value === String(stars)) ? stars : undefined,
    sort: hotelSorts.find((item) => item.value === search["sort"])?.value,
  };
}

function destinationLabel(destination: Destination): string {
  return `${destination.name}, ${destination.country}`;
}

function findPlace(text: string): Destination | undefined {
  const query = text.trim().toLowerCase();
  return destinations.find(
    (item) => item.name.toLowerCase() === query || destinationLabel(item).toLowerCase() === query,
  );
}

function hotelCriteria(search: HotelSearch): string {
  return JSON.stringify([search.where, search.checkin, search.checkout, search.guests, search.rooms]);
}

function Results({ search, destination }: { search: HotelSearch; destination: Destination }): ReactElement {
  const navigate = useNavigate({ from: "/hotels" });
  const preferences = usePreferences();
  const { start, end } = searchDates(search.checkin, search.checkout, 1);
  const stay = start && end ? start.until(end).days : 1;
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
          options={hotelRatings}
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

interface HotelDraft {
  key: string;
  where: string;
  guests: string;
  rooms: string;
  dates: DateRangeValue;
}

function hotelDraft(search: HotelSearch, destination: Destination | undefined, key: string): HotelDraft {
  return {
    key,
    where: destination ? destinationLabel(destination) : "",
    guests: String(search.guests ?? 2),
    rooms: String(search.rooms ?? 1),
    dates: searchDates(search.checkin, search.checkout, 1),
  };
}

export function HotelsPage(): ReactElement {
  const search = useSearch({ from: "/hotels" });
  const navigate = useNavigate({ from: "/hotels" });
  const current = search.where ? findDestination(search.where) : undefined;
  const key = hotelCriteria(search);
  const [draft, setDraft] = useState(() => hotelDraft(search, current, key));
  const [error, setError] = useState<string | undefined>();
  if (draft.key !== key) {
    setDraft(hotelDraft(search, current, key));
    setError(undefined);
  }
  const query = draft.where.trim().toLowerCase();
  const suggestions = query ? destinations.filter((item) => destinationLabel(item).toLowerCase().includes(query)) : [];

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const destination = findPlace(field(data, "where"));
    if (!destination) {
      setError("Pick a destination from the list.");
      const invalid = form.elements.namedItem("where");
      if (invalid instanceof HTMLInputElement) invalid.focus();
      return;
    }
    setError(undefined);
    const checkin = searchDate(field(data, "checkin"))?.toString();
    const checkout = searchDate(field(data, "checkout"))?.toString();
    if (!checkin || !checkout || checkout <= checkin) return;
    void navigate({
      search: {
        where: destination.id,
        guests: searchCount(data.get("guests"), maxGuests) ?? 2,
        rooms: searchCount(data.get("rooms"), maxRooms) ?? 1,
        checkin,
        checkout,
      },
    });
  }

  return (
    <TravelPage title="Hotels" documentTitle="Hotels" className="travel-search-page">
      <form className="travel-search-form" onSubmit={submit} aria-label="Search hotels">
        <div className="travel-search-fields">
          <Combobox<Destination>
            label="Destination"
            name="where"
            value={draft.where}
            onValueChange={(where) => {
              setDraft({ ...draft, where });
              setError(undefined);
            }}
            suggestions={suggestions.slice(0, 8)}
            getSuggestionText={destinationLabel}
            getSuggestionKey={(item) => item.id}
            suggestionsLabel="Destinations"
            autoComplete="off"
            required
            error={error}
          />
          <DateRangePicker
            aria-label="Dates"
            startLabel="Check-in"
            endLabel="Check-out"
            startName="checkin"
            endName="checkout"
            minLength={1}
            value={draft.dates}
            onValueChange={(dates) => setDraft({ ...draft, dates })}
            required
            className="travel-search-dates"
          />
          <Select
            label="Guests"
            name="guests"
            value={draft.guests}
            onValueChange={(value) => setDraft({ ...draft, guests: value ?? "2" })}
            options={Array.from({ length: maxGuests }, (_, index) => ({
              value: String(index + 1),
              label: String(index + 1),
            }))}
          />
          <Select
            label="Rooms"
            name="rooms"
            value={draft.rooms}
            onValueChange={(value) => setDraft({ ...draft, rooms: value ?? "1" })}
            options={Array.from({ length: maxRooms }, (_, index) => ({
              value: String(index + 1),
              label: String(index + 1),
            }))}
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
