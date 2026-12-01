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

function key(): string {
  return crypto.randomUUID();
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
    preferences: { theme: "system", artistImages: true, rememberQueue: true },
  };
}

function isLibrary(value: unknown): value is Library {
  return (
    typeof value === "object" &&
    value !== null &&
    "collection" in value &&
    "playlists" in value &&
    Array.isArray(value.playlists) &&
    "preferences" in value
  );
}

function read(): Library {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (isLibrary(parsed)) {
        return { ...parsed, preferences: { ...initialLibrary().preferences, ...parsed.preferences } };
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
  return albumId in library.collection;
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

export function reorderPlaylist(id: string, order: readonly PlaylistEntry[]): void {
  changePlaylist(id, (playlist) => ({ ...playlist, entries: [...order] }));
}

export function setPreference<K extends keyof Preferences>(name: K, value: Preferences[K]): void {
  update((library) => ({ ...library, preferences: { ...library.preferences, [name]: value } }));
}
