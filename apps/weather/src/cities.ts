/**
 * Places the app knows about. Every forecast is generated from these climate settings, so the data is fictional
 * but each city keeps a believable climate of its own.
 */

export type RegionId = "north-america" | "south-america" | "europe" | "africa" | "asia" | "oceania";

export interface Region {
  readonly id: RegionId;
  readonly name: string;
  /** Map bounds in degrees: west, south, east, north. */
  readonly bounds: readonly [number, number, number, number];
  /** Where the label sits on the world map. */
  readonly label: readonly [number, number];
}

export const regions: readonly Region[] = [
  { id: "north-america", name: "North America", bounds: [-170, 12, -50, 72], label: [-100, 58] },
  { id: "south-america", name: "South America", bounds: [-90, -56, -30, 14], label: [-60, -1] },
  { id: "europe", name: "Europe", bounds: [-26, 34, 45, 70], label: [20, 64] },
  { id: "africa", name: "Africa", bounds: [-20, -36, 54, 38], label: [18, 18] },
  { id: "asia", name: "Asia", bounds: [40, -6, 150, 60], label: [92, 50] },
  { id: "oceania", name: "Oceania", bounds: [108, -48, 182, -4], label: [134, -21] },
];

export function regionById(id: string): Region | undefined {
  return regions.find((region) => region.id === id);
}

export interface City {
  readonly id: string;
  readonly name: string;
  /** State or province and country, as shown under the city name. */
  readonly area: string;
  readonly region: RegionId;
  readonly lat: number;
  readonly lon: number;
  /** Hours from UTC (standard time). */
  readonly utcOffset: number;
  /** Annual mean temperature, °C. */
  readonly mean: number;
  /** Half the difference between the warmest and coldest month, °C. */
  readonly seasonal: number;
  /** Difference between the day's high and low, °C. */
  readonly diurnal: number;
  /** Annual precipitation, mm. */
  readonly rainfall: number;
  /** Month (0–11) with the most rain, or `null` when rain falls evenly. */
  readonly wetMonth: number | null;
  /** Typical wind, km/h. */
  readonly wind: number;
  /** Shows a dry, open landscape in clear weather. */
  readonly arid: boolean;
}

type CityRow = readonly [
  id: string,
  name: string,
  area: string,
  region: RegionId,
  lat: number,
  lon: number,
  utcOffset: number,
  mean: number,
  seasonal: number,
  diurnal: number,
  rainfall: number,
  wetMonth: number | null,
  wind: number,
  arid?: boolean,
];

const rows: readonly CityRow[] = [
  ["seattle", "Seattle", "Washington, United States", "north-america", 47.6, -122.3, -8, 11.5, 7.5, 8, 950, 11, 13],
  ["new-york", "New York", "New York, United States", "north-america", 40.7, -74, -5, 13, 12, 8, 1200, null, 17],
  ["chicago", "Chicago", "Illinois, United States", "north-america", 41.9, -87.6, -6, 10.5, 14, 9, 950, 5, 19],
  ["denver", "Denver", "Colorado, United States", "north-america", 39.7, -105, -7, 10.5, 11.5, 15, 400, 4, 14],
  [
    "los-angeles",
    "Los Angeles",
    "California, United States",
    "north-america",
    34,
    -118.2,
    -8,
    18.5,
    4.5,
    9,
    380,
    1,
    10,
  ],
  ["miami", "Miami", "Florida, United States", "north-america", 25.8, -80.2, -5, 25.5, 3.5, 7, 1500, 7, 15],
  ["toronto", "Toronto", "Ontario, Canada", "north-america", 43.7, -79.4, -5, 9.5, 13, 8, 830, null, 16],
  ["vancouver", "Vancouver", "British Columbia, Canada", "north-america", 49.3, -123.1, -8, 11, 7, 7, 1450, 11, 12],
  ["anchorage", "Anchorage", "Alaska, United States", "north-america", 61.2, -149.9, -9, 3, 11, 7, 420, 8, 11],
  ["mexico-city", "Mexico City", "Mexico", "north-america", 19.4, -99.1, -6, 17, 3, 14, 820, 7, 9],
  ["rio", "Rio de Janeiro", "Brazil", "south-america", -22.9, -43.2, -3, 24, 3, 7, 1200, 0, 12],
  ["buenos-aires", "Buenos Aires", "Argentina", "south-america", -34.6, -58.4, -3, 18, 6.5, 9, 1200, 2, 16],
  ["lima", "Lima", "Peru", "south-america", -12, -77, -5, 19.5, 3.5, 5, 15, null, 13, true],
  ["santiago", "Santiago", "Chile", "south-america", -33.4, -70.6, -4, 15, 6.5, 15, 310, 6, 9],
  ["bogota", "Bogotá", "Colombia", "south-america", 4.7, -74.1, -5, 14, 0.5, 12, 950, 4, 10],
  ["london", "London", "England, United Kingdom", "europe", 51.5, -0.1, 0, 11.5, 7, 8, 600, 10, 16],
  ["paris", "Paris", "Île-de-France, France", "europe", 48.9, 2.35, 1, 12.5, 8, 9, 640, 4, 14],
  ["berlin", "Berlin", "Germany", "europe", 52.5, 13.4, 1, 10, 9.5, 8, 570, 6, 15],
  ["madrid", "Madrid", "Spain", "europe", 40.4, -3.7, 1, 15, 10, 12, 420, 10, 12, true],
  ["rome", "Rome", "Lazio, Italy", "europe", 41.9, 12.5, 1, 16, 8.5, 11, 800, 10, 11],
  ["stockholm", "Stockholm", "Sweden", "europe", 59.3, 18.1, 1, 7.5, 10, 7, 540, 7, 15],
  ["reykjavik", "Reykjavík", "Iceland", "europe", 64.1, -21.9, 0, 5, 6, 5, 850, 9, 24],
  ["moscow", "Moscow", "Russia", "europe", 55.8, 37.6, 3, 6, 13, 8, 700, 6, 13],
  ["istanbul", "Istanbul", "Türkiye", "europe", 41, 29, 3, 15, 9, 7, 820, 11, 18],
  ["cairo", "Cairo", "Egypt", "africa", 30, 31.2, 2, 22.5, 7, 12, 25, null, 14, true],
  ["lagos", "Lagos", "Nigeria", "africa", 6.5, 3.4, 1, 27, 1.5, 7, 1500, 5, 12],
  ["nairobi", "Nairobi", "Kenya", "africa", -1.3, 36.8, 3, 18, 1.5, 12, 870, 3, 14],
  ["cape-town", "Cape Town", "South Africa", "africa", -33.9, 18.4, 2, 17, 4.5, 9, 520, 6, 22],
  ["marrakesh", "Marrakesh", "Morocco", "africa", 31.6, -8, 1, 20, 8, 14, 250, 1, 10, true],
  ["tokyo", "Tokyo", "Japan", "asia", 35.7, 139.7, 9, 16, 10, 7, 1500, 8, 13],
  ["beijing", "Beijing", "China", "asia", 39.9, 116.4, 8, 12.5, 15, 10, 570, 6, 11],
  ["seoul", "Seoul", "South Korea", "asia", 37.6, 127, 9, 13, 14, 8, 1400, 6, 10],
  ["hong-kong", "Hong Kong", "China", "asia", 22.3, 114.2, 8, 23.5, 6, 5, 2400, 7, 16],
  ["bangkok", "Bangkok", "Thailand", "asia", 13.8, 100.5, 7, 28.5, 1.8, 8, 1500, 8, 9],
  ["singapore", "Singapore", "Singapore", "asia", 1.35, 103.8, 8, 27.5, 0.7, 7, 2300, 11, 9],
  ["mumbai", "Mumbai", "Maharashtra, India", "asia", 19.1, 72.9, 5.5, 27.5, 2.5, 7, 2200, 6, 13],
  ["delhi", "New Delhi", "Delhi, India", "asia", 28.6, 77.2, 5.5, 25, 9, 11, 790, 6, 8, true],
  ["dubai", "Dubai", "United Arab Emirates", "asia", 25.2, 55.3, 4, 28, 8, 10, 90, 1, 15, true],
  ["sydney", "Sydney", "New South Wales, Australia", "oceania", -33.9, 151.2, 10, 18.5, 5, 8, 1200, 5, 17],
  ["melbourne", "Melbourne", "Victoria, Australia", "oceania", -37.8, 145, 10, 15.5, 5.5, 10, 650, 9, 18],
  ["perth", "Perth", "Western Australia, Australia", "oceania", -31.95, 115.9, 8, 18.5, 6, 11, 730, 6, 19, true],
  ["auckland", "Auckland", "New Zealand", "oceania", -36.8, 174.8, 12, 15.5, 4, 7, 1200, 6, 20],
  ["honolulu", "Honolulu", "Hawaii, United States", "north-america", 21.3, -157.9, -10, 25.5, 2, 7, 450, 11, 18],
];

export const cities: readonly City[] = rows.map(
  ([id, name, area, region, lat, lon, utcOffset, mean, seasonal, diurnal, rainfall, wetMonth, wind, arid]) => ({
    id,
    name,
    area,
    region,
    lat,
    lon,
    utcOffset,
    mean,
    seasonal,
    diurnal,
    rainfall,
    wetMonth,
    wind,
    arid: arid ?? false,
  }),
);

const byId = new Map(cities.map((city) => [city.id, city]));

export function cityById(id: string): City | undefined {
  return byId.get(id);
}

/** A city that always exists, for defaults. */
export function cityOrDefault(id: string): City {
  const city = byId.get(id) ?? byId.get("seattle");
  if (!city) throw new Error("Weather needs its default city.");
  return city;
}

function searchText(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll(/[,\s]+/gu, " ")
    .trim();
}

/** Cities ordered for search: name and area prefixes first, then partial matches. */
export function searchCities(query: string, limit = 8): City[] {
  const text = searchText(query);
  if (!text) return [];
  const starts: City[] = [];
  const contains: City[] = [];
  for (const city of cities) {
    const name = searchText(city.name);
    const location = `${name} ${searchText(city.area)}`;
    if (location.startsWith(text)) starts.push(city);
    else if (location.includes(text)) contains.push(city);
  }
  return [...starts, ...contains].slice(0, limit);
}
