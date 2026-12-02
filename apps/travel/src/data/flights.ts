import { seeded } from "./destinations.js";

export interface Airport {
  readonly code: string;
  readonly city: string;
  readonly country: string;
  /** Rough position for flight times: longitude and latitude in degrees. */
  readonly lon: number;
  readonly lat: number;
}

export const airports: readonly Airport[] = [
  { code: "LIS", city: "Lisbon", country: "Portugal", lon: -9.1, lat: 38.7 },
  { code: "FNC", city: "Funchal", country: "Portugal", lon: -16.8, lat: 32.7 },
  { code: "CPH", city: "Copenhagen", country: "Denmark", lon: 12.6, lat: 55.6 },
  { code: "PRG", city: "Prague", country: "Czech Republic", lon: 14.3, lat: 50.1 },
  { code: "KEF", city: "Reykjavík", country: "Iceland", lon: -22.6, lat: 64 },
  { code: "VCE", city: "Venice", country: "Italy", lon: 12.3, lat: 45.5 },
  { code: "LHR", city: "London", country: "United Kingdom", lon: -0.5, lat: 51.5 },
  { code: "CDG", city: "Paris", country: "France", lon: 2.5, lat: 49 },
  { code: "FRA", city: "Frankfurt", country: "Germany", lon: 8.6, lat: 50 },
  { code: "IST", city: "Istanbul", country: "Turkey", lon: 28.7, lat: 41.3 },
  { code: "DXB", city: "Dubai", country: "United Arab Emirates", lon: 55.4, lat: 25.3 },
  { code: "AMM", city: "Amman", country: "Jordan", lon: 35.9, lat: 31.7 },
  { code: "RAK", city: "Marrakech", country: "Morocco", lon: -8, lat: 31.6 },
  { code: "CPT", city: "Cape Town", country: "South Africa", lon: 18.6, lat: -34 },
  { code: "ZNZ", city: "Zanzibar", country: "Tanzania", lon: 39.2, lat: -6.2 },
  { code: "KIX", city: "Osaka (for Kyoto)", country: "Japan", lon: 135.2, lat: 34.4 },
  { code: "HKG", city: "Hong Kong", country: "China", lon: 113.9, lat: 22.3 },
  { code: "SIN", city: "Singapore", country: "Singapore", lon: 104, lat: 1.4 },
  { code: "DPS", city: "Denpasar (Bali)", country: "Indonesia", lon: 115.2, lat: -8.7 },
  { code: "HAN", city: "Hanoi", country: "Vietnam", lon: 105.8, lat: 21.2 },
  { code: "YVR", city: "Vancouver", country: "Canada", lon: -123.2, lat: 49.2 },
  { code: "YYC", city: "Calgary (for Banff)", country: "Canada", lon: -114, lat: 51.1 },
  { code: "JFK", city: "New York", country: "United States", lon: -73.8, lat: 40.6 },
  { code: "SFO", city: "San Francisco", country: "United States", lon: -122.4, lat: 37.6 },
  { code: "SEA", city: "Seattle", country: "United States", lon: -122.3, lat: 47.4 },
  { code: "ORD", city: "Chicago", country: "United States", lon: -87.9, lat: 42 },
  { code: "OAX", city: "Oaxaca", country: "Mexico", lon: -96.7, lat: 17 },
  { code: "SYD", city: "Sydney", country: "Australia", lon: 151.2, lat: -33.9 },
  { code: "ZQN", city: "Queenstown", country: "New Zealand", lon: 168.7, lat: -45 },
  { code: "CNS", city: "Cairns", country: "Australia", lon: 145.8, lat: -16.9 },
  { code: "NAN", city: "Nadi", country: "Fiji", lon: 177.4, lat: -17.8 },
  { code: "PUQ", city: "Punta Arenas", country: "Chile", lon: -70.9, lat: -53 },
  { code: "SCL", city: "Santiago", country: "Chile", lon: -70.8, lat: -33.4 },
  { code: "GIG", city: "Rio de Janeiro", country: "Brazil", lon: -43.2, lat: -22.8 },
  { code: "CUZ", city: "Cusco", country: "Peru", lon: -71.9, lat: -13.5 },
  { code: "NAS", city: "Nassau", country: "Bahamas", lon: -77.5, lat: 25 },
  { code: "UVF", city: "St. Lucia", country: "St. Lucia", lon: -60.9, lat: 13.7 },
  { code: "MBJ", city: "Montego Bay (for Negril)", country: "Jamaica", lon: -77.9, lat: 18.5 },
];

export function airportLabel(airport: Airport): string {
  return `${airport.city} (${airport.code})`;
}

/** Finds an airport from a code, a city name or a suggestion label. */
export function findAirport(text: string): Airport | undefined {
  const query = text.trim().toLowerCase();
  if (!query) return undefined;
  return (
    airports.find((airport) => airport.code.toLowerCase() === query) ??
    airports.find((airport) => airportLabel(airport).toLowerCase() === query) ??
    airports.find((airport) => airport.city.toLowerCase() === query)
  );
}

export const airlines: readonly string[] = [
  "Northwind Air",
  "Aurora Pacific",
  "Sundial Airways",
  "Meridian Air",
  "Coastline Express",
  "Polar Jet",
  "Atlas Blue",
  "Kestrel Airlines",
];

export type CabinClass = "economy" | "premium" | "business" | "first";

export const cabinClasses: readonly { value: CabinClass; label: string }[] = [
  { value: "economy", label: "Economy" },
  { value: "premium", label: "Premium economy" },
  { value: "business", label: "Business" },
  { value: "first", label: "First" },
];

const classFactor: Readonly<Record<CabinClass, number>> = { economy: 1, premium: 1.7, business: 3.6, first: 6 };

export interface Flight {
  readonly id: string;
  readonly airline: string;
  readonly number: string;
  /** Minutes after midnight, local time at the origin. */
  readonly depart: number;
  /** Minutes after midnight on the departure day, local time at the destination (may pass 1440). */
  readonly arrive: number;
  readonly duration: number;
  readonly stops: number;
  readonly via: readonly string[];
  /** Total fare in US dollars for all travelers. */
  readonly price: number;
}

function distanceKm(from: Airport, to: Airport): number {
  const rad = Math.PI / 180;
  const dLat = (to.lat - from.lat) * rad;
  const dLon = (to.lon - from.lon) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(from.lat * rad) * Math.cos(to.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

const hubs = ["FRA", "IST", "DXB", "LHR", "CDG", "SIN", "HKG", "ORD", "SFO"];

export interface FlightQuery {
  readonly from: Airport;
  readonly to: Airport;
  readonly date: string;
  readonly travelers: number;
  readonly cabin: CabinClass;
  readonly returnDate?: string | undefined;
}

export function searchFlights(query: FlightQuery): readonly Flight[] {
  const random = seeded(`${query.from.code}-${query.to.code}-${query.date}-${query.returnDate ?? ""}`);
  const km = distanceKm(query.from, query.to);
  const direct = Math.round(45 + km / 13.5);
  const offset = Math.round(((query.to.lon - query.from.lon) / 15) * 60);
  const results: Flight[] = [];
  const count = 9 + Math.floor(random() * 6);
  for (let index = 0; index < count; index++) {
    const stops = km < 2500 ? (random() < 0.7 ? 0 : 1) : random() < 0.25 ? 0 : random() < 0.75 ? 1 : 2;
    const layover = stops * (55 + Math.floor(random() * 150));
    const duration = Math.round((direct * (1 + stops * 0.12) + layover) / 5) * 5;
    const depart = Math.round((330 + random() * 1020) / 5) * 5;
    const airline = airlines[Math.floor(random() * airlines.length)] ?? "Northwind Air";
    const via = hubs
      .filter((code) => code !== query.from.code && code !== query.to.code)
      .map((code) => ({ code, order: random() }))
      .toSorted((a, b) => a.order - b.order)
      .slice(0, stops)
      .map(({ code }) => code);
    const base = 70 + km * 0.075 * (0.75 + random() * 0.6) - stops * 40;
    const fare = Math.max(59, base) * classFactor[query.cabin] * (query.returnDate ? 1.8 : 1);
    results.push({
      id: `f${index}`,
      airline,
      number: `${airline.slice(0, 1)}${airline.split(" ")[1]?.slice(0, 1) ?? "X"} ${100 + Math.floor(random() * 899)}`,
      depart,
      arrive: depart + duration + offset,
      duration,
      stops,
      via,
      price: Math.round(fare) * query.travelers,
    });
  }
  return results;
}

export function formatDuration(minutes: number): string {
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}
