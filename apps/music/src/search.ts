import { albumList, albumOf, artistOf, artistOrder, tracks } from "./catalog.js";
import type { Album, Artist, Track } from "./catalog.js";

export interface SearchHit {
  readonly label: string;
  readonly detail: string;
}

export interface SearchResults {
  readonly artists: readonly Artist[];
  readonly albums: readonly Album[];
  readonly songs: readonly Track[];
}

function normalize(text: string): string {
  return text.normalize("NFKD").replaceAll(/\p{M}/gu, "").toLocaleLowerCase();
}

function matches(text: string, query: string): boolean {
  return (
    normalize(text)
      .split(/[^\p{L}\p{N}]+/u)
      .some((word) => word.startsWith(query)) || normalize(text).startsWith(query)
  );
}

export function search(query: string): SearchResults {
  const needle = normalize(query.trim());
  if (!needle) return { artists: [], albums: [], songs: [] };
  return {
    artists: artistOrder.filter((artist) => matches(artist.name, needle)),
    albums: albumList.filter((album) => matches(album.title, needle) || matches(artistOf(album).name, needle)),
    songs: [...tracks.values()].filter((track) => matches(track.title, needle)),
  };
}

export function searchCatalog(query: string, limit: number): SearchHit[] {
  const results = search(query);
  return [
    ...results.artists.map((artist) => ({ label: artist.name, detail: "Artist" })),
    ...results.albums.map((album) => ({ label: album.title, detail: `Album by ${artistOf(album).name}` })),
    ...results.songs.map((track) => ({ label: track.title, detail: `Song on ${albumOf(track).title}` })),
  ].slice(0, limit);
}
