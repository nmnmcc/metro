import { Button, Combobox, DateRangePicker, Icon, Radio, RadioGroup, Select } from "@nmnmcc/metro";
import type { DateRangeValue } from "@nmnmcc/metro";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import type { ReactElement, SubmitEvent } from "react";

import { PageBar } from "../bars.js";
import { airportLabel, airports, cabinClasses, findAirport, formatDuration, searchFlights } from "../data/flights.js";
import type { Airport, CabinClass, Flight } from "../data/flights.js";
import { searchCount, searchDate, searchDates } from "../data/search.js";
import { formatMoney, usePreferences } from "../preferences.js";
import { EmptyState, TravelPage, field } from "./common.js";

type SortKey = "price" | "depart" | "arrive" | "duration" | "stops" | "airline";

export interface FlightSearch {
  from?: string | undefined;
  to?: string | undefined;
  depart?: string | undefined;
  ret?: string | undefined;
  trip?: "round" | "one" | undefined;
  cabin?: CabinClass | undefined;
  adults?: number | undefined;
  sort?: SortKey | undefined;
}

const sortKeys: readonly SortKey[] = ["price", "depart", "arrive", "duration", "stops", "airline"];
const maxAdults = 9;

export function validateFlightSearch(search: Record<string, unknown>): FlightSearch {
  const from = search["from"];
  const to = search["to"];
  const origin = typeof from === "string" ? findAirport(from) : undefined;
  const destination = typeof to === "string" ? findAirport(to) : undefined;
  const depart = searchDate(search["depart"])?.toString();
  const ret = searchDate(search["ret"])?.toString();
  const trip = search["trip"];
  // The router merges validation into the URL input, so invalid fields need an explicit replacement.
  return {
    from: origin?.code,
    to: destination?.code === origin?.code ? undefined : destination?.code,
    depart,
    ret: trip !== "one" && depart && ret && ret >= depart ? ret : undefined,
    trip: trip === "one" || trip === "round" ? trip : undefined,
    cabin: cabinClasses.find((item) => item.value === search["cabin"])?.value,
    adults: searchCount(search["adults"], maxAdults),
    sort: sortKeys.find((key) => key === search["sort"]),
  };
}

function clock(minutes: number): string {
  const day = Math.floor(minutes / 1440);
  const time = ((minutes % 1440) + 1440) % 1440;
  const hours = Math.floor(time / 60);
  const label = `${String(((hours + 11) % 12) + 1)}:${String(time % 60).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
  return day > 0 ? `${label} +${day}` : day < 0 ? `${label} −${-day}` : label;
}

function sorted(flights: readonly Flight[], key: SortKey): readonly Flight[] {
  const compare: Readonly<Record<SortKey, (a: Flight, b: Flight) => number>> = {
    price: (a, b) => a.price - b.price,
    depart: (a, b) => a.depart - b.depart,
    arrive: (a, b) => a.arrive - b.arrive,
    duration: (a, b) => a.duration - b.duration,
    stops: (a, b) => a.stops - b.stops || a.price - b.price,
    airline: (a, b) => a.airline.localeCompare(b.airline) || a.price - b.price,
  };
  return flights.toSorted(compare[key]);
}

function AirportField({
  label,
  name,
  value,
  onValueChange,
  error,
}: {
  label: string;
  name: string;
  value: string;
  onValueChange: (value: string) => void;
  error?: string | undefined;
}): ReactElement {
  const query = value.trim().toLowerCase();
  const suggestions = query
    ? airports.filter(
        (airport) =>
          airport.code.toLowerCase().startsWith(query) ||
          airport.city.toLowerCase().includes(query) ||
          airport.country.toLowerCase().startsWith(query),
      )
    : [];
  return (
    <Combobox<Airport>
      label={label}
      name={name}
      value={value}
      onValueChange={onValueChange}
      suggestions={suggestions.slice(0, 8)}
      getSuggestionText={airportLabel}
      getSuggestionKey={(airport) => airport.code}
      renderSuggestion={(airport) => (
        <span className="travel-airport-suggestion">
          <span>{airport.city}</span>
          <span className="travel-airport-code">{`${airport.code} · ${airport.country}`}</span>
        </span>
      )}
      suggestionsLabel={`${label} airports`}
      autoComplete="off"
      required
      error={error}
    />
  );
}

const sortLabels: Readonly<Record<SortKey, string>> = {
  airline: "Airline",
  depart: "Depart",
  arrive: "Arrive",
  stops: "Stops",
  duration: "Duration",
  price: "Price",
};

function flightCriteria(search: FlightSearch): string {
  return JSON.stringify([search.from, search.to, search.depart, search.ret, search.trip, search.cabin, search.adults]);
}

function Results({ search }: { search: FlightSearch }): ReactElement | null {
  const navigate = useNavigate({ from: "/flights" });
  const preferences = usePreferences();
  const from = search.from ? findAirport(search.from) : undefined;
  const to = search.to ? findAirport(search.to) : undefined;
  const returnDate = search.trip === "one" ? undefined : (search.ret ?? search.depart);
  const flights = useMemo(
    () =>
      from && to && search.depart
        ? searchFlights({
            from,
            to,
            date: search.depart,
            travelers: search.adults ?? 1,
            cabin: search.cabin ?? "economy",
            returnDate,
          })
        : [],
    [from, to, search.depart, search.adults, search.cabin, returnDate],
  );
  if (!from || !to || !search.depart) return null;
  const sort = search.sort ?? "price";
  const list = sorted(flights, sort);
  const cheapest = Math.min(...flights.map((flight) => flight.price));
  const travelers = search.adults ?? 1;
  const outbound = searchDate(search.depart);
  const inbound = searchDate(returnDate);
  const format = { dateStyle: "medium" } as const;
  return (
    <section className="travel-results" aria-labelledby="flight-results-title">
      <h2 id="flight-results-title" className="travel-results-title">
        {`${from.city} to ${to.city}`}
      </h2>
      <output className="travel-results-summary">
        {`${list.length} flights · ${search.trip === "one" ? "One way" : "Round trip"} · ${travelers} ${travelers === 1 ? "traveler" : "travelers"} · from ${formatMoney(cheapest, preferences)}`}
        {outbound && (
          <>
            {" · Depart "}
            <time dateTime={search.depart}>{outbound.toLocaleString("en-US", format)}</time>
          </>
        )}
        {inbound && (
          <>
            {" · Return "}
            <time dateTime={inbound.toString()}>{inbound.toLocaleString("en-US", format)}</time>
          </>
        )}
      </output>
      <table className="travel-flight-table">
        <thead>
          <tr>
            {(["airline", "depart", "arrive", "stops", "duration", "price"] as const).map((column) => (
              <th key={column} scope="col" aria-sort={sort === column ? "ascending" : undefined}>
                <button
                  type="button"
                  className="travel-sort-button"
                  onClick={() =>
                    void navigate({ search: (previous) => ({ ...previous, sort: column }), replace: true })
                  }
                >
                  {sortLabels[column]}
                  {sort === column && <Icon name="down" />}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((flight) => (
            <tr key={flight.id}>
              <td data-label="Airline">
                <span className="travel-flight-airline">{flight.airline}</span>
                <span className="travel-flight-number">{flight.number}</span>
              </td>
              <td data-label="Depart">{clock(flight.depart)}</td>
              <td data-label="Arrive">{clock(flight.arrive)}</td>
              <td data-label="Stops">
                {flight.stops === 0 ? "Nonstop" : `${flight.stops} ${flight.stops === 1 ? "stop" : "stops"}`}
                {flight.via.length > 0 && <span className="travel-flight-via">{flight.via.join(", ")}</span>}
              </td>
              <td data-label="Duration">{formatDuration(flight.duration)}</td>
              <td data-label="Price" className="travel-flight-price">
                {formatMoney(flight.price, preferences)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

interface FlightDraft {
  key: string;
  from: string;
  to: string;
  trip: "round" | "one";
  cabin: string;
  adults: string;
  dates: DateRangeValue;
}

function flightDraft(search: FlightSearch, key: string): FlightDraft {
  const from = findAirport(search.from ?? "SEA");
  const to = search.to ? findAirport(search.to) : undefined;
  return {
    key,
    from: from ? airportLabel(from) : "",
    to: to ? airportLabel(to) : "",
    trip: search.trip ?? "round",
    cabin: search.cabin ?? "economy",
    adults: String(search.adults ?? 1),
    dates: searchDates(search.depart, search.ret),
  };
}

export function FlightsPage(): ReactElement {
  const search = useSearch({ from: "/flights" });
  const navigate = useNavigate({ from: "/flights" });
  const key = flightCriteria(search);
  const [draft, setDraft] = useState(() => flightDraft(search, key));
  const [errors, setErrors] = useState<{ from?: string | undefined; to?: string | undefined }>({});
  if (draft.key !== key) {
    setDraft(flightDraft(search, key));
    setErrors({});
  }

  function editAirport(name: "from" | "to", value: string): void {
    setDraft({ ...draft, [name]: value });
    setErrors(name === "from" ? {} : { ...errors, to: undefined });
  }

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const from = findAirport(field(data, "from"));
    const to = findAirport(field(data, "to"));
    const next: { from?: string; to?: string } = {};
    if (!from) next.from = "Pick a city or airport from the list.";
    if (!to) next.to = "Pick a city or airport from the list.";
    else if (from && from.code === to.code) next.to = "Choose a different destination.";
    setErrors(next);
    if (!from || !to || next.to) {
      const invalid = form.elements.namedItem(next.from ? "from" : "to");
      if (invalid instanceof HTMLInputElement) invalid.focus();
      return;
    }
    const depart = searchDate(field(data, "depart"))?.toString();
    const ret = searchDate(field(data, "return"))?.toString();
    if (!depart || (draft.trip === "round" && !ret)) return;
    const cabin = cabinClasses.find((item) => item.value === data.get("cabin"))?.value ?? "economy";
    void navigate({
      search: {
        from: from.code,
        to: to.code,
        trip: draft.trip,
        cabin,
        adults: searchCount(data.get("adults"), maxAdults) ?? 1,
        depart,
        ...(draft.trip === "round" && ret ? { ret } : {}),
      },
    });
  }

  const results = search.from && search.to && search.depart;
  return (
    <TravelPage title="Flights" documentTitle="Flights" className="travel-search-page">
      <form className="travel-search-form" onSubmit={submit} aria-label="Search flights">
        <RadioGroup
          label="Trip"
          name="trip"
          orientation="horizontal"
          value={draft.trip}
          onValueChange={(value) => setDraft({ ...draft, trip: value === "one" ? "one" : "round" })}
          className="travel-search-trip"
        >
          <Radio value="round">Round trip</Radio>
          <Radio value="one">One way</Radio>
        </RadioGroup>
        <div className="travel-search-fields">
          <AirportField
            label="From"
            name="from"
            value={draft.from}
            onValueChange={(value) => editAirport("from", value)}
            error={errors.from}
          />
          <AirportField
            label="To"
            name="to"
            value={draft.to}
            onValueChange={(value) => editAirport("to", value)}
            error={errors.to}
          />
          <DateRangePicker
            aria-label="Dates"
            startLabel="Depart"
            endLabel="Return"
            startName="depart"
            endName="return"
            endDisabled={draft.trip === "one"}
            value={draft.dates}
            onValueChange={(dates) => setDraft({ ...draft, dates })}
            required
            className="travel-search-dates"
          />
          <Select
            label="Adults"
            name="adults"
            value={draft.adults}
            onValueChange={(value) => setDraft({ ...draft, adults: value ?? "1" })}
            options={Array.from({ length: maxAdults }, (_, index) => ({
              value: String(index + 1),
              label: String(index + 1),
            }))}
          />
          <Select
            label="Class"
            name="cabin"
            value={draft.cabin}
            onValueChange={(value) => setDraft({ ...draft, cabin: value ?? "economy" })}
            options={cabinClasses}
          />
        </div>
        <Button type="submit" variant="accent" className="travel-search-submit">
          Search flights
        </Button>
      </form>
      {results ? (
        <Results search={search} />
      ) : (
        <EmptyState>
          <p>
            Enter where you&apos;re leaving from and where you&apos;d like to go to compare fares from several airlines.
          </p>
        </EmptyState>
      )}
      <PageBar />
    </TravelPage>
  );
}
