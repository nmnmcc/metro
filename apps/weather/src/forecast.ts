import type { City } from "./cities.js";

/** Conditions in the order of their cloud and precipitation. */
export type Condition =
  | "clear"
  | "mostly-sunny"
  | "partly-cloudy"
  | "mostly-cloudy"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "showers"
  | "rain"
  | "thunderstorms"
  | "sleet"
  | "flurries"
  | "snow";

const dayNames: Record<Condition, string> = {
  clear: "Sunny",
  "mostly-sunny": "Mostly Sunny",
  "partly-cloudy": "Partly Sunny",
  "mostly-cloudy": "Mostly Cloudy",
  cloudy: "Cloudy",
  fog: "Fog",
  drizzle: "Light Rain",
  showers: "Rain Showers",
  rain: "Rain",
  thunderstorms: "Thunderstorms",
  sleet: "Sleet",
  flurries: "Light Snow",
  snow: "Snow",
};

const nightNames: Partial<Record<Condition, string>> = {
  clear: "Clear",
  "mostly-sunny": "Mostly Clear",
  "partly-cloudy": "Partly Cloudy",
};

export function conditionName(condition: Condition, night = false): string {
  return (night ? nightNames[condition] : undefined) ?? dayNames[condition];
}

export function isWet(condition: Condition): boolean {
  return ["drizzle", "showers", "rain", "thunderstorms", "sleet", "flurries", "snow"].includes(condition);
}

/* Deterministic randomness ---------------------------------------------------------------------------------- */

function hash(text: string): number {
  let value = 2_166_136_261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.codePointAt(index) ?? 0;
    value = Math.imul(value, 16_777_619);
  }
  return value >>> 0;
}

/** A number in [0, 1) that is always the same for the same key. */
function noise(key: string): number {
  let value = hash(key) + 0x6d_2b_79_f5;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
}

function phase(city: City, name: string): number {
  return noise(`${city.id}:${name}`) * Math.PI * 2;
}

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/* Time ------------------------------------------------------------------------------------------------------ */

const DAY = 86_400_000;

/** A city's local clock. `date` holds local wall time in its UTC fields. */
export interface LocalTime {
  readonly date: Date;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
}

export function localTime(city: City, now: number): LocalTime {
  const shifted = now + city.utcOffset * 3_600_000;
  const date = new Date(shifted);
  return { date, day: Math.floor(shifted / DAY), hour: date.getUTCHours(), minute: date.getUTCMinutes() };
}

/** Local wall-clock date of an absolute day number. */
export function dayDate(day: number): Date {
  return new Date(day * DAY);
}

function dayOfYear(day: number): number {
  const date = dayDate(day);
  return Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / DAY);
}

/* Climate ------------------------------------------------------------------------------------------------- */

/** Average temperature for a day of the year: coldest in mid-January in the north, mid-July in the south. */
function seasonalMean(city: City, doy: number): number {
  const hemisphere = city.lat >= 0 ? 1 : -1;
  return city.mean - hemisphere * city.seasonal * Math.cos((2 * Math.PI * (doy - 15)) / 365);
}

function monthlyRain(city: City, month: number): number {
  const shape = city.wetMonth === null ? 1 : 1 + 0.85 * Math.cos((2 * Math.PI * (month - city.wetMonth)) / 12);
  return (city.rainfall / 12) * shape;
}

function rainDaysFor(rain: number): number {
  return 22 * (1 - Math.exp(-rain / 90));
}

export interface MonthClimate {
  readonly month: number;
  readonly high: number;
  readonly low: number;
  readonly recordHigh: number;
  readonly recordLow: number;
  /** mm */
  readonly rainfall: number;
  readonly rainDays: number;
  readonly snowDays: number;
}

export function climate(city: City): MonthClimate[] {
  return Array.from({ length: 12 }, (_, month) => {
    const doy = Math.round(month * 30.4 + 15);
    const average = seasonalMean(city, doy);
    const high = average + city.diurnal / 2;
    const low = average - city.diurnal / 2;
    const rainfall = monthlyRain(city, month);
    const days = rainDaysFor(rainfall);
    const snowShare = clamp((2 - average) / 8, 0, 1);
    return {
      month,
      high,
      low,
      recordHigh: high + 8 + noise(`${city.id}:rh:${month}`) * 6,
      recordLow: low - 9 - noise(`${city.id}:rl:${month}`) * 7,
      rainfall,
      rainDays: Math.round(days * (1 - snowShare)),
      snowDays: Math.round(days * snowShare),
    };
  });
}

/* Daily forecast ---------------------------------------------------------------------------------------------- */

export interface DayForecast {
  readonly day: number;
  readonly condition: Condition;
  readonly nightCondition: Condition;
  /** °C */
  readonly high: number;
  readonly low: number;
  /** Chance of precipitation, 0–100. */
  readonly precipitation: number;
  /** km/h */
  readonly wind: number;
  readonly windDirection: number;
  readonly humidity: number;
  readonly uv: number;
  /** Local hours, fractional. */
  readonly sunrise: number;
  readonly sunset: number;
  readonly moon: string;
  /** mm expected */
  readonly amount: number;
}

function anomaly(city: City, day: number): number {
  return (
    3.2 * Math.sin(day / 2.9 + phase(city, "a")) +
    1.8 * Math.sin(day / 1.37 + phase(city, "b")) +
    (noise(`${city.id}:t:${day}`) - 0.5)
  );
}

function wetness(city: City, day: number): number {
  const month = dayDate(day).getUTCMonth();
  const base = rainDaysFor(monthlyRain(city, month)) / 30;
  return clamp(
    base + 0.32 * Math.sin(day / 2.3 + phase(city, "w")) + 0.22 * (noise(`${city.id}:w:${day}`) - 0.5),
    0,
    0.95,
  );
}

function cloudCondition(cloud: number): Condition {
  if (cloud < 0.15) return "clear";
  if (cloud < 0.35) return "mostly-sunny";
  if (cloud < 0.55) return "partly-cloudy";
  if (cloud < 0.78) return "mostly-cloudy";
  return "cloudy";
}

function wetCondition(city: City, day: number, chance: number, high: number, low: number): Condition {
  const roll = noise(`${city.id}:p:${day}`);
  if (high < 1) return chance > 0.8 ? "snow" : "flurries";
  if (high < 4 && low < 0) return roll < 0.5 ? "sleet" : "flurries";
  if (high > 24 && roll < 0.45) return "thunderstorms";
  if (chance > 0.82) return "rain";
  return roll < 0.5 ? "showers" : "drizzle";
}

function sunTimes(city: City, doy: number): { sunrise: number; sunset: number; declination: number } {
  const declination = -23.44 * Math.cos((2 * Math.PI * (doy + 10)) / 365);
  const radians = Math.PI / 180;
  const cosine = -Math.tan(city.lat * radians) * Math.tan(declination * radians);
  const length = (2 * Math.acos(clamp(cosine, -1, 1))) / radians / 15;
  const noon = 12 - (city.lon - 15 * city.utcOffset) / 15;
  return { sunrise: noon - length / 2, sunset: noon + length / 2, declination };
}

const moonPhases = [
  "New moon",
  "Waxing crescent",
  "First quarter",
  "Waxing gibbous",
  "Full moon",
  "Waning gibbous",
  "Last quarter",
  "Waning crescent",
];

function moonPhase(day: number): string {
  const age = (((day - 10_962.76) % 29.530_59) + 29.530_59) % 29.530_59;
  return moonPhases[Math.round((age / 29.530_59) * 8) % 8] ?? "New moon";
}

export function dayForecast(city: City, day: number): DayForecast {
  const doy = dayOfYear(day);
  const average = seasonalMean(city, doy);
  const shift = anomaly(city, day);
  const high = average + city.diurnal / 2 + shift + (noise(`${city.id}:h:${day}`) - 0.5);
  const low = average - city.diurnal / 2 + shift * 0.8 + (noise(`${city.id}:l:${day}`) - 0.5);
  const wet = wetness(city, day);
  const chance = Math.round(wet * 10) * 10;
  const cloud = clamp(wet * 1.15 + 0.3 * (noise(`${city.id}:c:${day}`) - 0.3), 0, 1);
  const foggy = !city.arid && wet > 0.3 && wet < 0.55 && noise(`${city.id}:f:${day}`) < 0.14;
  const condition = chance >= 60 ? wetCondition(city, day, wet, high, low) : foggy ? "fog" : cloudCondition(cloud);
  const nightCloud = clamp(cloud + 0.3 * (noise(`${city.id}:n:${day}`) - 0.5), 0, 1);
  const nightCondition = chance >= 70 ? condition : cloudCondition(nightCloud);
  const { sunrise, sunset, declination } = sunTimes(city, doy);
  const elevation = 90 - Math.abs(city.lat - declination);
  const uv = Math.round(
    clamp(11.5 * Math.sin((Math.max(0, elevation) * Math.PI) / 180) ** 2.4 * (1 - 0.55 * cloud), 0, 12),
  );
  return {
    day,
    condition,
    nightCondition,
    high,
    low,
    precipitation: chance,
    wind: city.wind * (0.55 + 0.9 * noise(`${city.id}:v:${day}`)),
    windDirection: (Math.round(noise(`${city.id}:d:${day}`) * 8) * 45) % 360,
    humidity: Math.round(clamp(38 + 55 * wet - (city.arid ? 22 : 0) + 8 * noise(`${city.id}:u:${day}`), 12, 98)),
    uv,
    sunrise,
    sunset,
    moon: moonPhase(day),
    amount: chance >= 40 ? wet * wet * (city.rainfall / 120) * (0.6 + noise(`${city.id}:m:${day}`)) : 0,
  };
}

export function dailyForecast(city: City, today: number, count = 10): DayForecast[] {
  return Array.from({ length: count }, (_, offset) => dayForecast(city, today + offset));
}

/* Hourly forecast --------------------------------------------------------------------------------------------- */

export interface HourForecast {
  readonly day: number;
  /** 0–23, local */
  readonly hour: number;
  readonly condition: Condition;
  readonly night: boolean;
  readonly temperature: number;
  readonly feelsLike: number;
  readonly precipitation: number;
  readonly wind: number;
  readonly windDirection: number;
  readonly humidity: number;
}

/** Cosine easing between two values. */
function ease(from: number, to: number, progress: number): number {
  return from + (to - from) * ((1 - Math.cos(Math.PI * clamp(progress, 0, 1))) / 2);
}

function temperatureAt(city: City, day: number, hour: number): number {
  const today = dayForecast(city, day);
  if (hour >= 6 && hour <= 15) return ease(today.low, today.high, (hour - 6) / 9);
  if (hour > 15) return ease(today.high, dayForecast(city, day + 1).low, (hour - 15) / 15);
  return ease(dayForecast(city, day - 1).high, today.low, (hour + 9) / 15);
}

/** Apparent temperature: wind chill when cold, humidity when warm. */
export function apparent(temperature: number, wind: number, humidity: number): number {
  if (temperature <= 10 && wind > 4.8) {
    const v = wind ** 0.16;
    return 13.12 + 0.6215 * temperature - 11.37 * v + 0.3965 * temperature * v;
  }
  const vapour = (humidity / 100) * 6.105 * Math.exp((17.27 * temperature) / (237.7 + temperature));
  const feels = temperature + 0.33 * vapour - 0.7 * (wind / 3.6) - 4;
  return temperature > 20 ? Math.max(temperature, feels) : temperature + (feels - temperature) * 0.3;
}

export function hourForecast(city: City, day: number, hour: number): HourForecast {
  const forecast = dayForecast(city, day);
  const night = hour < forecast.sunrise || hour >= forecast.sunset;
  const wave = Math.sin(hour / 3.1 + phase(city, `hr${day}`));
  const precipitation = clamp(Math.round((forecast.precipitation + wave * 25) / 10) * 10, 0, 100);
  let condition: Condition;
  if (isWet(forecast.condition)) condition = precipitation >= 50 ? forecast.condition : "mostly-cloudy";
  else if (forecast.condition === "fog") condition = hour < 11 || night ? "fog" : "mostly-cloudy";
  else {
    const base = night ? forecast.nightCondition : forecast.condition;
    const order: Condition[] = ["clear", "mostly-sunny", "partly-cloudy", "mostly-cloudy", "cloudy"];
    const index = clamp(order.indexOf(base) + Math.round(wave * 0.8), 0, order.length - 1);
    condition = order[index] ?? base;
  }
  const temperature = temperatureAt(city, day, hour);
  const wind = forecast.wind * (0.7 + 0.5 * Math.sin((Math.PI * (hour - 4)) / 20) ** 2);
  const humidity = Math.round(clamp(forecast.humidity + 14 * Math.cos((Math.PI * (hour - 5)) / 12), 10, 100));
  return {
    day,
    hour,
    condition,
    night,
    temperature,
    feelsLike: apparent(temperature, wind, humidity),
    precipitation,
    wind,
    windDirection: forecast.windDirection,
    humidity,
  };
}

/** Hours from `fromHour` on `day`, running into the next days. */
export function hourlyForecast(city: City, day: number, fromHour: number, count: number): HourForecast[] {
  return Array.from({ length: count }, (_, offset) => {
    const total = fromHour + offset;
    return hourForecast(city, day + Math.floor(total / 24), total % 24);
  });
}

/* Current conditions ------------------------------------------------------------------------------------------ */

export interface Observation {
  readonly time: LocalTime;
  readonly updated: Date;
  readonly condition: Condition;
  readonly night: boolean;
  readonly temperature: number;
  readonly feelsLike: number;
  /** Current chance of precipitation, 0–100. */
  readonly precipitation: number;
  readonly wind: number;
  readonly windDirection: number;
  /** km */
  readonly visibility: number;
  readonly humidity: number;
  /** hPa */
  readonly pressure: number;
  readonly dewPoint: number;
  readonly today: DayForecast;
}

function visibilityFor(condition: Condition): number {
  switch (condition) {
    case "fog":
      return 0.8;
    case "snow":
      return 2.4;
    case "thunderstorms":
    case "rain":
    case "sleet":
      return 6.4;
    case "showers":
    case "flurries":
    case "drizzle":
      return 9.7;
    case "mostly-cloudy":
    case "cloudy":
      return 14.5;
    case "clear":
    case "mostly-sunny":
    case "partly-cloudy":
      return 16.1;
  }
}

export function observe(city: City, now: number): Observation {
  const time = localTime(city, now);
  const current = hourForecast(city, time.day, time.hour);
  const next = hourForecast(city, time.day + (time.hour === 23 ? 1 : 0), (time.hour + 1) % 24);
  const temperature = current.temperature + (next.temperature - current.temperature) * (time.minute / 60);
  const today = dayForecast(city, time.day);
  const magnus = Math.log(current.humidity / 100) + (17.62 * temperature) / (243.12 + temperature);
  const updatedMinute = Math.floor(time.minute / 15) * 15;
  const updated = new Date(time.date);
  updated.setUTCMinutes(updatedMinute, 0, 0);
  return {
    time,
    updated,
    condition: current.condition,
    night: current.night,
    temperature,
    feelsLike: apparent(temperature, current.wind, current.humidity),
    precipitation: current.precipitation,
    wind: current.wind,
    windDirection: current.windDirection,
    visibility: visibilityFor(current.condition),
    humidity: current.humidity,
    pressure: 1016 - today.precipitation / 8 + 5 * Math.sin(time.day / 3 + phase(city, "p")),
    dewPoint: (243.12 * magnus) / (17.62 - magnus),
    today,
  };
}
