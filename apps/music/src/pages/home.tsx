import { Hub, HubSection, Icon, RouterLink, useTilt } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import { AlbumArt } from "../art.js";
import {
  albumOf,
  artistOf,
  genreSlug,
  genres,
  newReleases,
  requireAlbum,
  spotlightAlbum,
  topAlbums,
} from "../catalog.js";
import type { Track } from "../catalog.js";
import { collectionAlbums, collectionTracks, useLibrary } from "../library.js";
import { usePlayer } from "../player.js";
import { AlbumTile, Mosaic, MusicPage, NowPlayingMark } from "../ui.js";

function UpNextTile({ track, position }: { track: Track; position: number }): ReactElement {
  const { playAt } = usePlayer();
  const tilt = useTilt<HTMLButtonElement>();
  const album = albumOf(track);
  return (
    <button
      ref={tilt}
      type="button"
      className="music-tile music-tile--none music-tile--small"
      aria-label={`Play ${track.title} by ${artistOf(track).name}`}
      title={`${track.title}\n${artistOf(track).name}`}
      onClick={() => playAt(position)}
    >
      <AlbumArt album={album} className="music-tile-art" />
    </button>
  );
}

function NowPlayingGroup(): ReactElement {
  const player = usePlayer();
  const library = useLibrary();
  const bigTilt = useTilt<HTMLAnchorElement>();
  const allTilt = useTilt<HTMLButtonElement>();
  const toggleTilt = useTilt<HTMLButtonElement>();
  const nextTilt = useTilt<HTMLButtonElement>();
  const owned = collectionAlbums(library);
  const { current, pending, playing } = player;
  const canPause = playing || pending;
  const libraryIds = collectionTracks(library).map((track) => track.id);
  const upNext = player.queue.slice(player.position + 1, player.position + 4);
  return (
    <div className="music-now-group">
      <RouterLink ref={bigTilt} to="/now-playing" className="music-tile music-now-tile" data-metro-focus="now-playing">
        {current ? (
          <AlbumArt album={albumOf(current)} className="music-tile-art" />
        ) : (
          <Mosaic albums={owned} className="music-tile-art" />
        )}
        <span className="music-tile-band">
          <span className="music-tile-kicker">
            {current && <NowPlayingMark playing={player.playing} />}
            {current ? (pending ? "getting ready" : playing ? "now playing" : "paused") : "nothing playing"}
          </span>
          <span className="music-tile-title">{current?.title ?? "Pick something to play"}</span>
          <span className="music-tile-subtitle">{current ? artistOf(current).name : "Your music is ready"}</span>
        </span>
      </RouterLink>
      <section className="music-now-next" aria-label="Up next">
        {upNext.map((track, index) => (
          <UpNextTile
            key={`${track.id}-${player.position + 1 + index}`}
            track={track}
            position={player.position + 1 + index}
          />
        ))}
      </section>
      <button
        ref={allTilt}
        type="button"
        className="music-tile music-action-tile music-action-tile--accent"
        disabled={libraryIds.length === 0}
        onClick={() => player.play(libraryIds, undefined, { shuffle: true })}
      >
        <Icon name="shuffle" />
        <span className="music-tile-title">play all music</span>
      </button>
      <button
        ref={toggleTilt}
        type="button"
        className="music-tile music-action-tile"
        aria-label={canPause ? "Pause" : "Play"}
        disabled={!current}
        onClick={player.toggle}
      >
        <Icon name={canPause ? "pause" : "play"} />
      </button>
      <button
        ref={nextTilt}
        type="button"
        className="music-tile music-action-tile"
        aria-label="Next song"
        disabled={!current || (player.position >= player.queue.length - 1 && player.repeat === "off")}
        onClick={player.next}
      >
        <Icon name="skip-forward" />
      </button>
    </div>
  );
}

function MyMusicGroup(): ReactElement {
  const library = useLibrary();
  const owned = collectionAlbums(library).toSorted(
    (a, b) => (library.collection[b.id] ?? 0) - (library.collection[a.id] ?? 0),
  );
  const [first, ...rest] = owned;
  const linkTilt = useTilt<HTMLAnchorElement>();
  return (
    <div className="music-mine-group">
      {first && <AlbumTile album={first} caption="band" className="music-tile--large" />}
      {rest.slice(0, 11).map((album) => (
        <AlbumTile key={album.id} album={album} caption="none" className="music-tile--small" />
      ))}
      <RouterLink ref={linkTilt} to="/collection" className="music-tile music-action-tile music-collection-tile">
        <span className="music-tile-count">{owned.length}</span>
        <span className="music-tile-subtitle">{owned.length === 1 ? "album" : "albums"}</span>
        <span className="music-tile-title">go to collection</span>
      </RouterLink>
    </div>
  );
}

function SpotlightGroup(): ReactElement {
  const heroTilt = useTilt<HTMLAnchorElement>();
  const artist = artistOf(spotlightAlbum);
  const second = requireAlbum("lighthouse-ballroom");
  const third = requireAlbum("drift-hours");
  return (
    <div className="music-spotlight-group">
      <RouterLink
        ref={heroTilt}
        to="/album/$albumId"
        params={{ albumId: spotlightAlbum.id }}
        className="music-tile music-hero-tile"
        data-metro-focus="spotlight"
      >
        <AlbumArt album={spotlightAlbum} className="music-tile-art" />
        <span className="music-tile-band">
          <span className="music-tile-kicker">new album</span>
          <span className="music-tile-title">{spotlightAlbum.title}</span>
          <span className="music-tile-subtitle">
            {artist.name} returns with six slow, luminous pieces written through the long winter dark.
          </span>
        </span>
      </RouterLink>
      <AlbumTile album={second} caption="band" className="music-tile--medium" />
      <AlbumTile album={third} caption="band" className="music-tile--medium" />
    </div>
  );
}

function TopAlbumsGroup(): ReactElement {
  return (
    <ol className="music-top-list">
      {topAlbums.slice(0, 7).map((album, index) => (
        <li key={album.id}>
          <RouterLink
            to="/album/$albumId"
            params={{ albumId: album.id }}
            className="music-top-row metro-press"
            data-metro-focus={`top-${album.id}`}
          >
            <AlbumArt album={album} className="music-top-art" />
            <span className="music-top-rank">{index + 1}</span>
            <span className="music-top-text">
              <span className="music-tile-title">{album.title}</span>
              <span className="music-tile-subtitle">{artistOf(album).name}</span>
            </span>
          </RouterLink>
        </li>
      ))}
    </ol>
  );
}

export function Home(): ReactElement {
  return (
    <MusicPage title="Music" hub>
      <Hub label="Music" className="music-hub">
        <HubSection header="now playing" value="now-playing" headerLink={<RouterLink to="/now-playing" />}>
          <NowPlayingGroup />
        </HubSection>
        <HubSection header="my music" value="my-music" headerLink={<RouterLink to="/collection" />}>
          <MyMusicGroup />
        </HubSection>
        <HubSection header="spotlight" value="spotlight">
          <SpotlightGroup />
        </HubSection>
        <HubSection
          header="new releases"
          value="new-releases"
          headerLink={<RouterLink to="/browse" search={{ list: "new" }} />}
        >
          <div className="music-release-group">
            {newReleases.slice(0, 4).map((album) => (
              <AlbumTile key={album.id} album={album} caption="band" className="music-tile--medium" />
            ))}
          </div>
        </HubSection>
        <HubSection
          header="top albums"
          value="top-albums"
          headerLink={<RouterLink to="/browse" search={{ list: "top" }} />}
        >
          <TopAlbumsGroup />
        </HubSection>
        <HubSection header="genres" value="genres">
          <ul className="music-genre-list">
            <li>
              <RouterLink to="/browse" search={{ list: "all" }} className="music-genre-link">
                all genres
              </RouterLink>
            </li>
            {genres.map((genre) => (
              <li key={genre}>
                <RouterLink to="/browse" search={{ list: "all", genre: genreSlug(genre) }} className="music-genre-link">
                  {genre.toLocaleLowerCase()}
                </RouterLink>
              </li>
            ))}
          </ul>
        </HubSection>
      </Hub>
    </MusicPage>
  );
}
