import { photo } from "@metro-demo/photos";
import { GridView, ListView, RouterLink, Select, SemanticZoom, useMediaQuery } from "@nmnmcc/metro";
import type { ItemGroup } from "@nmnmcc/metro";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { AlbumArt } from "../art.js";
import { albumCount, albumOf, albums, albumsBy, artistOf, artists, duration, sortName, songCount } from "../catalog.js";
import type { Album, Artist, Track } from "../catalog.js";
import { usePageSubject, useSelectionCommands } from "../commands.js";
import type { Selection } from "../commands.js";
import { collectionAlbums, playlistTracks, useLibrary } from "../library.js";
import type { Library, Playlist } from "../library.js";
import { usePlayer } from "../player.js";
import { EmptyState, Mosaic, MusicPage } from "../ui.js";

export type CollectionView = "albums" | "artists" | "songs" | "playlists";
export type CollectionSort = "az" | "year" | "added" | "artist";

export const collectionViews: readonly CollectionView[] = ["albums", "artists", "songs", "playlists"];
export const collectionSorts: readonly CollectionSort[] = ["az", "year", "added", "artist"];

const sortLabels: Record<CollectionSort, string> = {
  az: "A to Z",
  year: "Release year",
  added: "Date added",
  artist: "Artist",
};

const letters = "#ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

function albumByTitle(a: Album, b: Album): number {
  return sortName(a.title).localeCompare(sortName(b.title));
}

function trackByTitle(a: Track, b: Track): number {
  return sortName(a.title).localeCompare(sortName(b.title));
}

function letterOf(text: string): string {
  const first = sortName(text).normalize("NFKD").charAt(0).toLocaleUpperCase();
  return /[A-Z]/u.test(first) ? first : "#";
}

interface Grouping<T> {
  readonly groups: ItemGroup<T>[];
  readonly letters: boolean;
}

function groupBy<T>(items: readonly T[], keyOf: (item: T) => string, labelOf: (key: string) => string): ItemGroup<T>[] {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    map.set(key, [...(map.get(key) ?? []), item]);
  }
  return [...map].map(([key, list]) => ({ key, label: labelOf(key), items: list }));
}

const monthFormat = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });

function addedKey(library: Library, albumId: string): string {
  const time = new Date(library.collection[albumId] ?? 0);
  return `${time.getFullYear()}-${String(time.getMonth() + 1).padStart(2, "0")}`;
}

function addedLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return monthFormat.format(new Date(year ?? 2012, (month ?? 1) - 1, 1));
}

function sortAlbums(list: readonly Album[], sort: CollectionSort, library: Library): Grouping<Album> {
  const byTitle = albumByTitle;
  switch (sort) {
    case "az":
      return {
        groups: groupBy(
          list.toSorted(byTitle),
          (album) => letterOf(album.title),
          (key) => key,
        ),
        letters: true,
      };
    case "year":
      return {
        groups: groupBy(
          list.toSorted((a, b) => b.year - a.year || byTitle(a, b)),
          (album) => String(album.year),
          (key) => key,
        ),
        letters: false,
      };
    case "added":
      return {
        groups: groupBy(
          list.toSorted((a, b) => (library.collection[b.id] ?? 0) - (library.collection[a.id] ?? 0)),
          (album) => addedKey(library, album.id),
          addedLabel,
        ),
        letters: false,
      };
    case "artist":
      return {
        groups: groupBy(
          list.toSorted(
            (a, b) => sortName(artistOf(a).name).localeCompare(sortName(artistOf(b).name)) || b.year - a.year,
          ),
          (album) => letterOf(artistOf(album).name),
          (key) => key,
        ),
        letters: true,
      };
    default:
      return { groups: [], letters: false };
  }
}

function sortSongs(list: readonly Track[], sort: CollectionSort, library: Library): Grouping<Track> {
  const byTitle = trackByTitle;
  switch (sort) {
    case "az":
      return {
        groups: groupBy(
          list.toSorted(byTitle),
          (track) => letterOf(track.title),
          (key) => key,
        ),
        letters: true,
      };
    case "year":
      return {
        groups: groupBy(
          list.toSorted((a, b) => albumOf(b).year - albumOf(a).year || byTitle(a, b)),
          (track) => String(albumOf(track).year),
          (key) => key,
        ),
        letters: false,
      };
    case "added":
      return {
        groups: groupBy(
          list.toSorted(
            (a, b) =>
              (library.collection[b.albumId] ?? 0) - (library.collection[a.albumId] ?? 0) || a.number - b.number,
          ),
          (track) => addedKey(library, track.albumId),
          addedLabel,
        ),
        letters: false,
      };
    case "artist":
      return {
        groups: groupBy(
          list.toSorted(
            (a, b) => sortName(artistOf(a).name).localeCompare(sortName(artistOf(b).name)) || byTitle(a, b),
          ),
          (track) => letterOf(artistOf(track).name),
          (key) => key,
        ),
        letters: true,
      };
    default:
      return { groups: [], letters: false };
  }
}

function LetterOverview<T>({ groups, label }: { groups: readonly ItemGroup<T>[]; label: string }): ReactElement {
  const present = new Set(groups.map((group) => group.key));
  return (
    <section className="music-letters" aria-label={label}>
      {letters.map((letter) =>
        present.has(letter) ? (
          <button key={letter} type="button" className="music-letter" data-metro-anchor={letter}>
            {letter === "#" ? "#" : letter.toLocaleLowerCase()}
          </button>
        ) : (
          <span key={letter} className="music-letter" aria-hidden="true" data-empty="">
            {letter === "#" ? "#" : letter.toLocaleLowerCase()}
          </span>
        ),
      )}
    </section>
  );
}

function Zoomable<T>({
  grouping,
  label,
  children,
}: {
  grouping: Grouping<T>;
  label: string;
  children: ReactNode;
}): ReactElement {
  return (
    <SemanticZoom
      label={label}
      className="music-zoom"
      axis="responsive"
      zoomOutLabel="Zoom out"
      groups={grouping.groups.map((group) => ({
        id: group.key,
        label: group.label ?? group.key,
        summary: <span className="metro-type--caption">{group.items.length}</span>,
      }))}
      overview={grouping.letters ? <LetterOverview groups={grouping.groups} label={label} /> : undefined}
    >
      {children}
    </SemanticZoom>
  );
}

function AlbumCell({ album }: { album: Album }): ReactElement {
  return (
    <span className="music-cell">
      <AlbumArt album={album} className="music-cell-art" />
      <span className="music-cell-title">{album.title}</span>
      <span className="music-cell-subtitle">{artistOf(album).name}</span>
    </span>
  );
}

function AlbumRow({ album }: { album: Album }): ReactElement {
  return (
    <span className="music-row">
      <AlbumArt album={album} className="music-row-art" />
      <span className="music-row-text">
        <span className="music-cell-title">{album.title}</span>
        <span className="music-cell-subtitle">{artistOf(album).name}</span>
      </span>
    </span>
  );
}

function ArtistCell({ artist, count, row = false }: { artist: Artist; count: number; row?: boolean }): ReactElement {
  return (
    <span className={row ? "music-row" : "music-cell"}>
      <img
        src={photo(artist.photos[0] ?? "concert")}
        alt=""
        className={row ? "music-row-art" : "music-cell-art"}
        loading="lazy"
        decoding="async"
      />
      <span className={row ? "music-row-text" : "music-cell-text"}>
        <span className="music-cell-title">{artist.name}</span>
        <span className="music-cell-subtitle">{albumCount(count)}</span>
      </span>
    </span>
  );
}

function PlaylistCell({ playlist }: { playlist: Playlist }): ReactElement {
  const list = playlistTracks(playlist);
  const covers = [...new Set(list.map((track) => track.albumId))].flatMap((id) => {
    const album = albums.get(id);
    return album ? [album] : [];
  });
  return (
    <span className="music-cell">
      {covers.length > 0 ? (
        <Mosaic albums={covers} className="music-cell-art" />
      ) : (
        <span className="music-cell-art music-cell-placeholder" aria-hidden="true" />
      )}
      <span className="music-cell-title">{playlist.name}</span>
      <span className="music-cell-subtitle">{songCount(list.length)}</span>
    </span>
  );
}

function useNarrow(): boolean {
  return useMediaQuery("(width < 48em)");
}

function AlbumsView({ sort, library }: { sort: CollectionSort; library: Library }): ReactElement {
  const navigate = useNavigate();
  const narrow = useNarrow();
  const [selected, setSelected] = useState<readonly string[]>([]);
  const owned = collectionAlbums(library);
  const grouping = sortAlbums(owned, sort, library);
  const picked = selected.flatMap((id) => {
    const album = albums.get(id);
    return album ? [album] : [];
  });
  const artistIds = new Set(picked.map((album) => album.artistId));
  const selection: Selection = {
    trackIds: picked.flatMap((album) => album.tracks.map((track) => track.id)),
    albumIds: selected,
    artistId: artistIds.size === 1 ? [...artistIds][0] : undefined,
  };
  useSelectionCommands(selection, () => setSelected([]));
  if (owned.length === 0) {
    return (
      <EmptyState title="Your collection is empty.">
        <RouterLink to="/browse" search={{ list: "all" }} className="music-text-link">
          Find music to add
        </RouterLink>
      </EmptyState>
    );
  }
  const open = (album: Album): void => void navigate({ to: "/album/$albumId", params: { albumId: album.id } });
  return (
    <Zoomable grouping={grouping} label="Album groups">
      {narrow ? (
        <ListView<Album>
          aria-label="Albums"
          className="music-list"
          groups={grouping.groups}
          getKey={(album) => album.id}
          getLabel={(album) => album.title}
          selectionMode="multiple"
          selectedKeys={selected}
          onSelectionChange={setSelected}
          onItemClick={open}
          renderItem={(album) => <AlbumRow album={album} />}
        />
      ) : (
        <GridView<Album>
          aria-label="Albums"
          className="music-grid"
          groups={grouping.groups}
          getKey={(album) => album.id}
          getLabel={(album) => album.title}
          selectionMode="multiple"
          selectedKeys={selected}
          onSelectionChange={setSelected}
          onItemClick={open}
          renderItem={(album) => <AlbumCell album={album} />}
        />
      )}
    </Zoomable>
  );
}

function ArtistsView({ library }: { library: Library }): ReactElement {
  const navigate = useNavigate();
  const narrow = useNarrow();
  const [selected, setSelected] = useState<readonly string[]>([]);
  const owned = collectionAlbums(library);
  const counts = new Map<string, number>();
  for (const album of owned) counts.set(album.artistId, (counts.get(album.artistId) ?? 0) + 1);
  const list = [...counts.keys()]
    .flatMap((id) => {
      const artist = artists.get(id);
      return artist ? [artist] : [];
    })
    .toSorted((a, b) => sortName(a.name).localeCompare(sortName(b.name)));
  const grouping: Grouping<Artist> = {
    groups: groupBy(
      list,
      (artist) => letterOf(artist.name),
      (key) => key,
    ),
    letters: true,
  };
  const selection: Selection = {
    trackIds: selected.flatMap((id) =>
      albumsBy(id)
        .filter((album) => album.id in library.collection)
        .flatMap((album) => album.tracks.map((track) => track.id)),
    ),
    artistId: selected.length === 1 ? selected[0] : undefined,
  };
  useSelectionCommands(selection, () => setSelected([]));
  if (list.length === 0) return <EmptyState title="No artists in your collection yet." />;
  const open = (artist: Artist): void => void navigate({ to: "/artist/$artistId", params: { artistId: artist.id } });
  const common = {
    "aria-label": "Artists",
    groups: grouping.groups,
    getKey: (artist: Artist) => artist.id,
    getLabel: (artist: Artist) => artist.name,
    selectionMode: "multiple" as const,
    selectedKeys: selected,
    onSelectionChange: setSelected,
    onItemClick: open,
  };
  return (
    <Zoomable grouping={grouping} label="Artist groups">
      {narrow ? (
        <ListView<Artist>
          {...common}
          className="music-list"
          renderItem={(artist) => <ArtistCell artist={artist} count={counts.get(artist.id) ?? 0} row />}
        />
      ) : (
        <GridView<Artist>
          {...common}
          className="music-grid"
          renderItem={(artist) => <ArtistCell artist={artist} count={counts.get(artist.id) ?? 0} />}
        />
      )}
    </Zoomable>
  );
}

function SongsView({ sort, library }: { sort: CollectionSort; library: Library }): ReactElement {
  const player = usePlayer();
  const narrow = useNarrow();
  const [selected, setSelected] = useState<readonly string[]>([]);
  const owned = collectionAlbums(library).flatMap((album) => album.tracks);
  const grouping = sortSongs(owned, sort, library);
  const ordered = grouping.groups.flatMap((group) => group.items);
  const picked = selected.flatMap((id) => ordered.filter((track) => track.id === id));
  const artistIds = new Set(picked.map((track) => track.artistId));
  useSelectionCommands(
    { trackIds: picked.map((track) => track.id), artistId: artistIds.size === 1 ? [...artistIds][0] : undefined },
    () => setSelected([]),
  );
  if (owned.length === 0) return <EmptyState title="No songs in your collection yet." />;
  return (
    <Zoomable grouping={grouping} label="Song groups">
      <ListView<Track>
        aria-label="Songs"
        className="music-tracks music-song-table"
        data-columns={narrow ? "artist" : "artist album"}
        groups={grouping.groups}
        getKey={(track) => track.id}
        getLabel={(track) => track.title}
        selectionMode="multiple"
        selectedKeys={selected}
        onSelectionChange={setSelected}
        onItemClick={(track) =>
          player.play(
            ordered.map((item) => item.id),
            ordered.indexOf(track),
          )
        }
        renderItem={(track) => (
          <span className="music-track" data-current={player.current?.id === track.id || undefined}>
            <span className="music-track-title">{track.title}</span>
            <span className="music-track-meta">{artistOf(track).name}</span>
            {!narrow && <span className="music-track-meta">{albumOf(track).title}</span>}
            <span className="music-track-time">{duration(track.seconds)}</span>
          </span>
        )}
      />
    </Zoomable>
  );
}

function PlaylistsView({ library }: { library: Library }): ReactElement {
  const navigate = useNavigate();
  const narrow = useNarrow();
  const [selected, setSelected] = useState<readonly string[]>([]);
  usePageSubject({ kind: "playlists" });
  const picked = library.playlists.filter((playlist) => selected.includes(playlist.id));
  useSelectionCommands(
    {
      trackIds: picked.flatMap((playlist) => playlistTracks(playlist).map((track) => track.id)),
      playlistIds: picked.map((playlist) => playlist.id),
    },
    () => setSelected([]),
  );
  if (library.playlists.length === 0) {
    return (
      <EmptyState title="You don't have any playlists yet.">
        <p className="metro-muted">Select New playlist in the app bar, or add songs to a playlist from any album.</p>
      </EmptyState>
    );
  }
  const common = {
    "aria-label": "Playlists",
    items: library.playlists,
    getKey: (playlist: Playlist) => playlist.id,
    getLabel: (playlist: Playlist) => playlist.name,
    selectionMode: "multiple" as const,
    selectedKeys: selected,
    onSelectionChange: setSelected,
    onItemClick: (playlist: Playlist) =>
      void navigate({ to: "/playlist/$playlistId", params: { playlistId: playlist.id } }),
    renderItem: (playlist: Playlist) => <PlaylistCell playlist={playlist} />,
  };
  return narrow ? (
    <ListView<Playlist> {...common} className="music-list music-list--playlists" />
  ) : (
    <GridView<Playlist> {...common} className="music-grid" />
  );
}

export function Collection(): ReactElement {
  const search = useSearch({ from: "/collection" });
  const view = search.view ?? "albums";
  const sort = search.sort ?? "az";
  const navigate = useNavigate();
  const library = useLibrary();
  const content: Record<CollectionView, ReactElement> = {
    albums: <AlbumsView key={`albums-${sort}`} sort={sort} library={library} />,
    artists: <ArtistsView key="artists" library={library} />,
    songs: <SongsView key={`songs-${sort}`} sort={sort} library={library} />,
    playlists: <PlaylistsView key="playlists" library={library} />,
  };
  return (
    <MusicPage title="my music" className="music-collection-page">
      <div className="music-collection">
        <div className="music-collection-bar">
          <nav className="music-views" aria-label="Views">
            {collectionViews.map((name) => (
              <RouterLink
                key={name}
                to="/collection"
                search={{ view: name, sort }}
                replace
                className="music-view-link"
                aria-current={name === view ? "page" : undefined}
                data-metro-focus={`view-${name}`}
              >
                {name}
              </RouterLink>
            ))}
          </nav>
          {(view === "albums" || view === "songs") && (
            <Select
              className="music-sort"
              aria-label="Sort by"
              options={collectionSorts.map((value) => ({ value, label: sortLabels[value] }))}
              value={sort}
              onValueChange={(value) => {
                const next = collectionSorts.find((option) => option === value);
                if (next) void navigate({ to: "/collection", search: { view, sort: next }, replace: true });
              }}
            />
          )}
        </div>
        <div className="music-collection-view">{content[view]}</div>
      </div>
    </MusicPage>
  );
}
