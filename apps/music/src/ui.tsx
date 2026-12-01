import { ListView, Page, RouterLink, classes, useBackAction, useTilt } from "@nmnmcc/metro";
import type { MetroStyle } from "@nmnmcc/metro";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { AlbumArt } from "./art.js";
import { albumOf, artistOf, duration } from "./catalog.js";
import type { Album, Track } from "./catalog.js";
import { usePlayer } from "./player.js";

export function MusicPage({
  title,
  hub = false,
  className,
  utilities,
  children,
}: {
  title: string;
  hub?: boolean;
  className?: string;
  utilities?: ReactNode;
  children: ReactNode;
}): ReactElement {
  const back = useBackAction();
  const navigate = useNavigate();
  const home = useRouterState({ select: (state) => state.location.pathname === "/" });
  // A page opened from outside the app (a pinned tile, a shared link) still gets a way to its parent.
  const parent = !back && !home ? { label: "Music home", onBack: () => void navigate({ to: "/" }) } : undefined;
  return (
    <Page
      title={title}
      appTitle="Music"
      back={back ?? parent}
      axis={hub ? "responsive" : "vertical"}
      animate={false}
      utilities={utilities}
      className={classes("music-page", className)}
    >
      <title>{home ? "Music" : `${title} - Music`}</title>
      {children}
    </Page>
  );
}

/** Elapsed time of the current song, updated from the audio element. */
export function usePlaybackTime(): number {
  const { observeTime } = usePlayer();
  const [time, setTime] = useState(0);
  useEffect(() => observeTime(setTime), [observeTime]);
  return time;
}

export function AlbumTile({
  album,
  caption = "below",
  className,
  focusKey,
  children,
}: {
  album: Album;
  caption?: "below" | "band" | "none";
  className?: string;
  focusKey?: string;
  children?: ReactNode;
}): ReactElement {
  const tilt = useTilt<HTMLAnchorElement>();
  const artist = artistOf(album);
  return (
    <RouterLink
      ref={tilt}
      to="/album/$albumId"
      params={{ albumId: album.id }}
      className={classes("music-tile", `music-tile--${caption}`, className)}
      aria-label={caption === "none" ? `${album.title}, ${artist.name}` : undefined}
      data-metro-focus={focusKey ?? `album-${album.id}`}
      data-metro-anchor={focusKey ?? `album-${album.id}`}
      title={caption === "none" ? `${album.title}\n${artist.name}` : undefined}
    >
      <AlbumArt album={album} className="music-tile-art" />
      {caption !== "none" && (
        <span className="music-tile-caption">
          <span className="music-tile-title">{album.title}</span>
          <span className="music-tile-subtitle">{artist.name}</span>
        </span>
      )}
      {children}
    </RouterLink>
  );
}

/** A square of four album covers, used where a group of songs (a playlist, the whole collection) needs art. */
export function Mosaic({ albums, className }: { albums: readonly Album[]; className?: string }): ReactElement {
  const covers =
    albums.length === 0
      ? []
      : Array.from(
          { length: 4 },
          (_, index) => albums[(albums.length === 2 ? ([0, 1, 1, 0][index] ?? 0) : index) % albums.length],
        ).flatMap((album) => (album ? [album] : []));
  return (
    <span className={classes("music-mosaic", className)} aria-hidden="true">
      {covers.map((album, index) => (
        <AlbumArt key={`${album.id}-${String(index)}`} album={album} />
      ))}
    </span>
  );
}

export function NowPlayingMark({ playing }: { playing: boolean }): ReactElement {
  return (
    <span className="music-eq" data-playing={playing || undefined} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

export interface TrackListProps {
  label: string;
  items: readonly Track[];
  getKey?: (track: Track, index: number) => string;
  selectedKeys: readonly string[];
  onSelectionChange: (keys: readonly string[]) => void;
  /** Plays the list from the song the user picked. */
  onPlay: (index: number) => void;
  columns?: readonly ("number" | "artist" | "album" | "year" | "genre")[];
  reorderable?: boolean;
  onReorder?: (keys: readonly string[]) => void;
  className?: string;
  /** Number of rows to show before scrolling; the list grows to fit its songs up to this. */
  rows?: number;
}

const numberColumn: NonNullable<TrackListProps["columns"]> = ["number"];

function trackKey(track: Track): string {
  return track.id;
}

interface Row {
  readonly key: string;
  readonly index: number;
  readonly track: Track;
}

export function TrackList({
  label,
  items,
  getKey = trackKey,
  selectedKeys,
  onSelectionChange,
  onPlay,
  columns = numberColumn,
  reorderable = false,
  onReorder,
  className,
  rows,
}: TrackListProps): ReactElement {
  const { current, playing } = usePlayer();
  const list: Row[] = items.map((track, index) => ({ key: getKey(track, index), index, track }));
  const template = [
    columns.includes("number") ? "2.5rem" : "",
    "minmax(0, 2fr)",
    ...columns.filter((column) => column !== "number").map(() => "minmax(0, 1.4fr)"),
    "auto",
  ]
    .filter(Boolean)
    .join(" ");
  const style: MetroStyle = {
    "--music-rows": String(Math.min(rows ?? items.length, items.length)),
    "--music-track-columns": template,
  };
  return (
    <ListView<Row>
      aria-label={label}
      className={classes("music-tracks", rows !== undefined && "music-tracks--fixed", className)}
      style={style}
      data-columns={columns.join(" ")}
      items={list}
      getKey={(row) => row.key}
      getLabel={(row) => row.track.title}
      selectionMode="multiple"
      selectedKeys={selectedKeys}
      onSelectionChange={onSelectionChange}
      onItemClick={(row) => onPlay(row.index)}
      reorderable={reorderable}
      onReorder={(detail) => onReorder?.(detail.items.map((row) => row.key))}
      renderItem={(row) => {
        const { track } = row;
        const now = current?.id === track.id;
        const album = albumOf(track);
        return (
          <span className="music-track" data-current={now || undefined}>
            {columns.includes("number") && (
              <span className="music-track-number">{now ? <NowPlayingMark playing={playing} /> : track.number}</span>
            )}
            <span className="music-track-title">
              {!columns.includes("number") && now && <NowPlayingMark playing={playing} />}
              {track.title}
            </span>
            {columns.includes("artist") && <span className="music-track-meta">{artistOf(track).name}</span>}
            {columns.includes("album") && <span className="music-track-meta">{album.title}</span>}
            {columns.includes("year") && <span className="music-track-meta">{album.year}</span>}
            {columns.includes("genre") && <span className="music-track-meta">{album.genre}</span>}
            <span className="music-track-time">{duration(track.seconds)}</span>
          </span>
        );
      }}
    />
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }): ReactElement {
  return (
    <div className="music-empty">
      <p className="metro-type--subheader">{title}</p>
      {children}
    </div>
  );
}

export function ArtistLink({ artistId, children }: { artistId: string; children: ReactNode }): ReactElement {
  return (
    <RouterLink to="/artist/$artistId" params={{ artistId }} className="music-link">
      {children}
    </RouterLink>
  );
}
