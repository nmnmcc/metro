import { Button, Combobox, DateRangePicker, Icon, ProgressBar, Radio, RadioGroup, Select } from "@nmnmcc/metro";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import type { ReactElement, SubmitEvent } from "react";

import { PageBar } from "../bars.js";
import { airportLabel, airports, cabinClasses, findAirport, formatDuration, searchFlights } from "../data/flights.js";
import type { Airport, CabinClass, Flight } from "../data/flights.js";
import { formatMoney, usePreferences } from "../preferences.js";
import { EmptyState, TravelPage, field } from "./common.js";

type SortKey = "price" | "depart" | "arrive" | "duration" | "stops" | "airline";

export interface FlightSearch {
  from?: string;
  to?: string;
  depart?: string;
  ret?: string;
  trip?: "round" | "one";
  cabin?: CabinClass;
  adults?: number;
  sort?: SortKey;
}

const sortKeys: readonly SortKey[] = ["price", "depart", "arrive", "duration", "stops", "airline"];
const isoDate = /^\d{4}-\d{2}-\d{2}$/u;

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function validateFlightSearch(search: Record<string, unknown>): FlightSearch {
  const result: FlightSearch = {};
  const from = text(search["from"]);
  const to = text(search["to"]);
  const depart = text(search["depart"]);
  const ret = text(search["ret"]);
  if (from) result.from = from;
  if (to) result.to = to;
  if (depart && isoDate.test(depart)) result.depart = depart;
  if (ret && isoDate.test(ret)) result.ret = ret;
  if (search["trip"] === "one" || search["trip"] === "round") result.trip = search["trip"];
  const cabin = cabinClasses.find((item) => item.value === search["cabin"]);
  if (cabin) result.cabin = cabin.value;
  const adults = Number(search["adults"]);
  if (Number.isInteger(adults) && adults >= 1 && adults <= 9) result.adults = adults;
  const sort = sortKeys.find((key) => key === search["sort"]);
  if (sort) result.sort = sort;
  return result;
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
  defaultValue,
  error,
}: {
  label: string;
  name: string;
  defaultValue: string;
  error?: string | undefined;
}): ReactElement {
  const [value, setValue] = useState(defaultValue);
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
      onValueChange={setValue}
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

function Results({ search }: { search: FlightSearch }): ReactElement | null {
  const navigate = useNavigate({ from: "/flights" });
  const preferences = usePreferences();
  const from = search.from ? findAirport(search.from) : undefined;
  const to = search.to ? findAirport(search.to) : undefined;
  const key = JSON.stringify([search.from, search.to, search.depart, search.trip, search.cabin, search.adults]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setLoadedKey(key), 700);
    return () => window.clearTimeout(timer);
  }, [key]);
  const flights = useMemo(
    () =>
      from && to && search.depart
        ? searchFlights({
            from,
            to,
            date: search.depart,
            travelers: search.adults ?? 1,
            cabin: search.cabin ?? "economy",
            roundTrip: search.trip !== "one",
          })
        : [],
    [from, to, search.depart, search.adults, search.cabin, search.trip],
  );
  if (!from || !to || !search.depart) return null;
  const sort = search.sort ?? "price";
  if (loadedKey !== key) {
    return (
      <div className="travel-results-status">
        <output>{`Searching flights from ${from.city} to ${to.city}…`}</output>
        <ProgressBar indeterminate aria-label="Searching flights" />
      </div>
    );
  }
  const list = sorted(flights, sort);
  const cheapest = Math.min(...flights.map((flight) => flight.price));
  return (
    <section className="travel-results" aria-labelledby="flight-results-title">
      <h2 id="flight-results-title" className="travel-results-title">
        {`${from.city} to ${to.city}`}
      </h2>
      <output className="travel-results-summary">
        {`${list.length} flights · ${search.trip === "one" ? "One way" : "Round trip"} · ${search.adults ?? 1} ${(search.adults ?? 1) === 1 ? "traveler" : "travelers"} · from ${formatMoney(cheapest, preferences)}`}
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

export function FlightsPage(): ReactElement {
  const search = useSearch({ from: "/flights" });
  const navigate = useNavigate({ from: "/flights" });
  const [trip, setTrip] = useState<"round" | "one">(search.trip ?? "round");
  const [errors, setErrors] = useState<{ from?: string; to?: string }>({});

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const from = findAirport(field(data, "from"));
    const to = findAirport(field(data, "to"));
    const next: { from?: string; to?: string } = {};
    if (!from) next.from = "Pick a city or airport from the list.";
    if (!to) next.to = "Pick a city or airport from the list.";
    else if (from && from.code === to.code) next.to = "Choose a different destination.";
    setErrors(next);
    if (!from || !to || next.to) return;
    const depart = field(data, "depart");
    const ret = field(data, "return");
    const cabin = cabinClasses.find((item) => item.value === data.get("cabin"))?.value ?? "economy";
    void navigate({
      search: {
        from: from.code,
        to: to.code,
        trip,
        cabin,
        adults: Number(data.get("adults") ?? 1) || 1,
        ...(isoDate.test(depart) ? { depart } : {}),
        ...(trip === "round" && isoDate.test(ret) ? { ret } : {}),
      },
    });
  }

  const results = search.from && search.to && search.depart;
  return (
    <TravelPage title="Flights" documentTitle="Flights" className="travel-search-page">
      <form className="travel-search-form" onSubmit={submit} noValidate aria-label="Search flights">
        <RadioGroup
          label="Trip"
          name="trip"
          orientation="horizontal"
          value={trip}
          onValueChange={(value) => setTrip(value === "one" ? "one" : "round")}
          className="travel-search-trip"
        >
          <Radio value="round">Round trip</Radio>
          <Radio value="one">One way</Radio>
        </RadioGroup>
        <div className="travel-search-fields">
          <AirportField label="From" name="from" defaultValue={search.from ?? "SEA"} error={errors.from} />
          <AirportField label="To" name="to" defaultValue={search.to ?? ""} error={errors.to} />
          <DateRangePicker
            aria-label="Dates"
            startLabel="Depart"
            endLabel="Return"
            startName="depart"
            endName="return"
            endDisabled={trip === "one"}
            className="travel-search-dates"
          />
          <Select
            label="Adults"
            name="adults"
            defaultValue={String(search.adults ?? 1)}
            options={Array.from({ length: 9 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))}
          />
          <Select label="Class" name="cabin" defaultValue={search.cabin ?? "economy"} options={cabinClasses} />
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
