import { useSyncExternalStore } from "react";

const storageKey = "metro.travel.favorites";
const listeners = new Set<() => void>();
const empty: readonly string[] = [];

function read(): readonly string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : empty;
  } catch {
    return empty;
  }
}

let current = read();

export function toggleFavorite(id: string): void {
  current = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
  try {
    localStorage.setItem(storageKey, JSON.stringify(current));
  } catch {
    // Favorites stay for this session when storage is blocked.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useFavorites(): readonly string[] {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => empty,
  );
}
