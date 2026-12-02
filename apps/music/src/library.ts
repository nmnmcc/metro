import { useSyncExternalStore } from "react";

import { albumList, albums, tracks } from "./catalog.js";
import type { Album, Track } from "./catalog.js";

export interface PlaylistEntry {
  readonly key: string;
  readonly trackId: string;
}

export interface Playlist {
  readonly id: string;
  readonly name: string;
  readonly created: number;
  readonly entries: readonly PlaylistEntry[];
}

/** The app's brand color: the accent and the launch tile color in both themes. */
export const brandColor = "#e8501b";

export type ThemeChoice = "system" | "light" | "dark";

export interface Preferences {
  /** Light, dark, or the system setting. */
  readonly theme: ThemeChoice;
  /** Now playing shows artist pictures; off shows a mosaic of album art. */
  readonly artistImages: boolean;
  /** Now playing comes back after a reload. */
  readonly rememberQueue: boolean;
}

export interface Library {
  /** Album id → time it joined the collection. */
  readonly collection: Readonly<Record<string, number>>;
  readonly playlists: readonly Playlist[];
  readonly preferences: Preferences;
}

const storageKey = "metro-music:library:v1";
const defaultPreferences: Preferences = { theme: "system", artistImages: true, rememberQueue: true };

function key(): string {
  if (globalThis.isSecureContext) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function entries(ids: readonly string[]): PlaylistEntry[] {
  return ids.map((trackId) => ({ key: key(), trackId }));
}

function initialLibrary(): Library {
  const collection: Record<string, number> = {};
  for (const album of albumList) if (album.added) collection[album.id] = Date.parse(album.added);
  return {
    collection,
    playlists: [
      {
        id: "late-night-drive",
        name: "Late night drive",
        created: Date.parse("2012-11-03"),
        entries: entries([
          "night-bus-1",
          "container-songs-3",
          "ferry-lights-2",
          "observatory-2",
          "maasvlakte-6",
          "night-bus-7",
        ]),
      },
      {
        id: "sunday-morning",
        name: "Sunday morning",
        created: Date.parse("2012-10-21"),
        entries: entries([
          "screen-door-2",
          "barber-shop-sessions-3",
          "highlife-in-blue-3",
          "winter-hall-5",
          "upright-4",
        ]),
      },
    ],
    preferences: defaultPreferences,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 8_640_000_000_000_000;
}

function isEntry(value: unknown): value is PlaylistEntry {
  return isRecord(value) && typeof value["key"] === "string" && typeof value["trackId"] === "string";
}

function isPlaylist(value: unknown): value is Playlist {
  return (
    isRecord(value) &&
    typeof value["id"] === "string" &&
    typeof value["name"] === "string" &&
    isDate(value["created"]) &&
    Array.isArray(value["entries"]) &&
    value["entries"].every(isEntry)
  );
}

function readPreferences(value: unknown): Preferences {
  if (!isRecord(value)) return defaultPreferences;
  const { theme, artistImages, rememberQueue } = value;
  return {
    theme: theme === "light" || theme === "dark" ? theme : defaultPreferences.theme,
    artistImages: typeof artistImages === "boolean" ? artistImages : defaultPreferences.artistImages,
    rememberQueue: typeof rememberQueue === "boolean" ? rememberQueue : defaultPreferences.rememberQueue,
  };
}

function read(): Library {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (isRecord(parsed) && isRecord(parsed["collection"]) && Array.isArray(parsed["playlists"])) {
        return {
          collection: Object.fromEntries(
            Object.entries(parsed["collection"]).flatMap(([id, time]) =>
              albums.has(id) && isDate(time) ? [[id, time] as const] : [],
            ),
          ),
          playlists: parsed["playlists"].filter(isPlaylist),
          preferences: readPreferences(parsed["preferences"]),
        };
      }
    }
  } catch {
    // Storage can be unavailable (private windows); the default collection still works for this session.
  }
  return initialLibrary();
}

let current = read();
const listeners = new Set<() => void>();

function update(change: (library: Library) => Library): void {
  current = change(current);
  try {
    localStorage.setItem(storageKey, JSON.stringify(current));
  } catch {
    // Keep the change in memory when storage is full or blocked.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const sync = (event: StorageEvent): void => {
    if (event.key !== storageKey) return;
    current = read();
    listener();
  };
  addEventListener("storage", sync);
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", sync);
  };
}

export function useLibrary(): Library {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => current,
  );
}

export function libraryNow(): Library {
  return current;
}

export function inCollection(library: Library, albumId: string): boolean {
  return Object.hasOwn(library.collection, albumId);
}

export function collectionAlbums(library: Library): Album[] {
  return albumList.filter((album) => inCollection(library, album.id));
}

export function collectionTracks(library: Library): Track[] {
  return collectionAlbums(library).flatMap((album) => album.tracks);
}

export function addAlbums(ids: readonly string[]): void {
  update((library) => {
    const collection = { ...library.collection };
    const now = Date.now();
    for (const id of ids) if (albums.has(id) && !(id in collection)) collection[id] = now;
    return { ...library, collection };
  });
}

export function removeAlbums(ids: readonly string[]): void {
  update((library) => ({
    ...library,
    collection: Object.fromEntries(Object.entries(library.collection).filter(([id]) => !ids.includes(id))),
  }));
}

export function playlistTracks(playlist: Playlist): Track[] {
  return playlist.entries.flatMap((entry) => {
    const track = tracks.get(entry.trackId);
    return track ? [track] : [];
  });
}

export function createPlaylist(name: string, trackIds: readonly string[] = []): string {
  const id = key();
  update((library) => ({
    ...library,
    playlists: [...library.playlists, { id, name: name.trim(), created: Date.now(), entries: entries(trackIds) }],
  }));
  return id;
}

function changePlaylist(id: string, change: (playlist: Playlist) => Playlist): void {
  update((library) => ({
    ...library,
    playlists: library.playlists.map((playlist) => (playlist.id === id ? change(playlist) : playlist)),
  }));
}

export function renamePlaylist(id: string, name: string): void {
  changePlaylist(id, (playlist) => ({ ...playlist, name: name.trim() }));
}

export function deletePlaylist(id: string): void {
  update((library) => ({ ...library, playlists: library.playlists.filter((playlist) => playlist.id !== id) }));
}

export function addToPlaylist(id: string, trackIds: readonly string[]): void {
  changePlaylist(id, (playlist) => ({ ...playlist, entries: [...playlist.entries, ...entries(trackIds)] }));
}

export function removeFromPlaylist(id: string, keys: readonly string[]): void {
  changePlaylist(id, (playlist) => ({
    ...playlist,
    entries: playlist.entries.filter((entry) => !keys.includes(entry.key)),
  }));
}

export function reorderPlaylist(id: string, order: readonly string[]): void {
  changePlaylist(id, (playlist) => {
    const remaining = new Map(playlist.entries.map((entry) => [entry.key, entry]));
    const ordered = order.flatMap((entryKey) => {
      const entry = remaining.get(entryKey);
      remaining.delete(entryKey);
      return entry ? [entry] : [];
    });
    return { ...playlist, entries: [...ordered, ...remaining.values()] };
  });
}

export function setPreference<K extends keyof Preferences>(name: K, value: Preferences[K]): void {
  update((library) => ({ ...library, preferences: { ...library.preferences, [name]: value } }));
}
