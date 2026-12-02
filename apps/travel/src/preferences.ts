import { useSyncExternalStore } from "react";

import { convert, displayCurrencies } from "./data/currencies.js";

export interface Preferences {
  readonly theme: "system" | "light" | "dark";
  readonly temperature: "fahrenheit" | "celsius";
  readonly distance: "miles" | "kilometers";
  readonly currency: string;
}

const storageKey = "metro.travel.preferences";
const defaults: Preferences = { theme: "system", temperature: "fahrenheit", distance: "miles", currency: "USD" };
const listeners = new Set<() => void>();

function read(): Preferences {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
    if (typeof value !== "object" || value === null) return defaults;
    const record = value as Partial<Record<keyof Preferences, unknown>>;
    return {
      theme: record.theme === "light" || record.theme === "dark" ? record.theme : "system",
      temperature: record.temperature === "celsius" ? "celsius" : "fahrenheit",
      distance: record.distance === "kilometers" ? "kilometers" : "miles",
      currency: displayCurrencies.find(({ code }) => code === record.currency)?.code ?? defaults.currency,
    };
  } catch {
    return defaults;
  }
}

let current = read();

export function setPreferences(change: Partial<Preferences>): void {
  current = { ...current, ...change };
  try {
    localStorage.setItem(storageKey, JSON.stringify(current));
  } catch {
    // The choice still applies for this session when storage is blocked.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => defaults,
  );
}

export function formatTemperature(celsius: number, preferences: Preferences): string {
  return preferences.temperature === "celsius" ? `${Math.round(celsius)}°` : `${Math.round((celsius * 9) / 5 + 32)}°`;
}

export function temperatureUnit(preferences: Preferences): string {
  return preferences.temperature === "celsius" ? "°C" : "°F";
}

export function formatRain(mm: number, preferences: Preferences): string {
  return preferences.distance === "kilometers" ? `${Math.round(mm)} mm` : `${(mm / 25.4).toFixed(1)} in`;
}

export function formatDistance(km: number, preferences: Preferences): string {
  return preferences.distance === "kilometers" ? `${km.toFixed(1)} km` : `${(km * 0.621371).toFixed(1)} mi`;
}

export function formatMoney(dollars: number, preferences: Preferences, digits = 0): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: preferences.currency,
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(convert(dollars, "USD", preferences.currency));
}
