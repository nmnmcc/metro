/** Unit conversion and formatting. The app stores metric values and converts them for display. */

export type Unit = "F" | "C";

export function degrees(celsius: number, unit: Unit): number {
  return Math.round(unit === "F" ? (celsius * 9) / 5 + 32 : celsius);
}

/** "72°" */
export function temp(celsius: number, unit: Unit): string {
  return `${degrees(celsius, unit)}°`;
}

export function speed(kmh: number, unit: Unit): string {
  return unit === "F" ? `${Math.round(kmh * 0.621_371)} mph` : `${Math.round(kmh)} km/h`;
}

export function distance(km: number, unit: Unit): string {
  return unit === "F" ? `${(km * 0.621_371).toFixed(1)} mi` : `${km.toFixed(1)} km`;
}

export function pressure(hpa: number, unit: Unit): string {
  return unit === "F" ? `${(hpa * 0.029_53).toFixed(2)} in` : `${Math.round(hpa)} mb`;
}

export function rainfall(mm: number, unit: Unit): string {
  return unit === "F" ? `${(mm / 25.4).toFixed(2)} in` : `${Math.round(mm)} mm`;
}

const compass = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
const compassNames = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"] as const;

export function windDirection(degreesFrom: number): string {
  return compass[Math.round(degreesFrom / 45) % 8] ?? "N";
}

export function windDirectionName(degreesFrom: number): string {
  return compassNames[Math.round(degreesFrom / 45) % 8] ?? "north";
}

const hourFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
const weekdayFormat = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
const weekdayLongFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const longDateFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});
const monthFormat = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" });
const monthShortFormat = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

/** "3 PM" */
export function hourLabel(hour: number): string {
  return hourFormat.format(Date.UTC(2020, 0, 1, hour));
}

/** "3:45 PM" */
export function clock(date: Date): string {
  return timeFormat.format(date);
}

/** Fractional local hours as "6:52 AM". */
export function clockHours(hours: number): string {
  const minutes = Math.round((((hours % 24) + 24) % 24) * 60);
  return timeFormat.format(Date.UTC(2020, 0, 1, 0, minutes));
}

export function weekday(date: Date): string {
  return weekdayFormat.format(date);
}

export function weekdayLong(date: Date): string {
  return weekdayLongFormat.format(date);
}

/** "Nov 29" */
export function shortDate(date: Date): string {
  return dateFormat.format(date);
}

/** "Saturday, November 29" */
export function longDate(date: Date): string {
  return longDateFormat.format(date);
}

export function monthName(month: number): string {
  return monthFormat.format(Date.UTC(2020, month, 15));
}

export function monthShort(month: number): string {
  return monthShortFormat.format(Date.UTC(2020, month, 15));
}
