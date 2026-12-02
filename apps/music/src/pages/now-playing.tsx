import { photo } from "@metro-demo/photos";
import {
  BackButton,
  Flyout,
  IconButton,
  MetroProvider,
  ProgressBar,
  RouterLink,
  Slider,
  useBackAction,
  useMetroPlatform,
  usePrefersReducedMotion,
} from "@nmnmcc/metro";
import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import { AlbumArt } from "../art.js";
import { albumOf, artistOf, duration } from "../catalog.js";
import type { Album, Track } from "../catalog.js";
import { usePageSubject } from "../commands.js";
import { brandColor, collectionAlbums, useLibrary } from "../library.js";
import { usePlayer } from "../player.js";
import { NowPlayingMark, usePlaybackTime } from "../ui.js";

const slideSeconds = 9;

/** Slowly drifting artist pictures that cross-fade every few seconds. */
function ArtistImagery({ track }: { track: Track }): ReactElement {
  const reduced = usePrefersReducedMotion();
  const artist = artistOf(track);
  const [slide, setSlide] = useState({ artist: artist.id, index: 0 });
  const index = slide.artist === artist.id ? slide.index : 0;
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(
      () =>
        setSlide((current) => ({ artist: artist.id, index: (current.artist === artist.id ? current.index : 0) + 1 })),
      slideSeconds * 1000,
    );
    return () => clearInterval(timer);
  }, [artist.id, reduced]);
  return (
    <div className="music-np-imagery" aria-hidden="true">
      {artist.photos.map((key, photoIndex) => (
        <img
          key={`${artist.id}-${key}`}
          src={photo(key)}
          alt=""
          className="music-np-photo"
          data-active={photoIndex === index % artist.photos.length || undefined}
          data-drift={photoIndex % 2 === 0 ? "start" : "end"}
        />
      ))}
    </div>
  );
}

function AlbumMosaic({ albums }: { albums: readonly Album[] }): ReactElement {
  const covers = [...albums, ...albums, ...albums].slice(0, 24);
  return (
    <div className="music-np-mosaic" aria-hidden="true">
      {covers.map((album, index) => (
        <AlbumArt key={`${album.id}-${String(index)}`} album={album} />
      ))}
    </div>
  );
}

function Volume(): ReactElement {
  const player = usePlayer();
  const silent = player.muted || player.volume === 0;
  return (
    <Flyout
      aria-label="Volume"
      placement="top"
      trigger={<IconButton icon={silent ? "mute" : "volume"} label="Volume" showLabel className="music-np-button" />}
    >
      <div className="music-volume">
        <IconButton
          icon={silent ? "mute" : "volume"}
          label={silent ? "Unmute" : "Mute"}
          title={silent ? "Unmute" : "Mute"}
          onClick={player.toggleMute}
        />
        <Slider
          aria-label="Volume"
          className="music-volume-slider"
          value={player.muted ? 0 : player.volume}
          onValueChange={player.setVolume}
          formatValue={(value) => `${value}%`}
        />
        <span className="music-volume-value" aria-hidden="true">
          {player.muted ? 0 : player.volume}
        </span>
      </div>
    </Flyout>
  );
}

function Seek({ track }: { track: Track }): ReactElement {
  const player = usePlayer();
  const elapsed = usePlaybackTime();
  const time = player.seekable ? Math.min(elapsed, track.seconds) : 0;
  return (
    <div className="music-np-seek">
      <span className="music-np-time" aria-hidden="true">
        {duration(time)}
      </span>
      <Slider
        aria-label="Seek"
        className="music-np-slider"
        min={0}
        max={track.seconds}
        value={time}
        readOnly={!player.seekable}
        valueTooltip
        formatValue={(value) => `${duration(value)} of ${duration(track.seconds)}`}
        onValueChange={player.seek}
      />
      <span className="music-np-time" aria-hidden="true">
        -{duration(track.seconds - time)}
      </span>
    </div>
  );
}

export function NowPlaying(): ReactElement {
  const player = usePlayer();
  const library = useLibrary();
  const back = useBackAction();
  const platform = useMetroPlatform();
  const { current } = player;
  usePageSubject({ kind: "now-playing" });
  const upNext = player.queue.slice(player.position + 1, player.position + 7);
  const lastPosition = player.position >= player.queue.length - 1;
  const canPause = player.playing || player.pending;
  const title = current ? `${current.title} - Music` : "Now playing - Music";

  return (
    <MetroProvider theme="dark" accent={brandColor} platform={platform} className="music-np-provider">
      <main className="music-np" data-metro-page="">
        <title>{title}</title>
        {current &&
          (library.preferences.artistImages ? (
            <ArtistImagery track={current} />
          ) : (
            <AlbumMosaic albums={collectionAlbums(library)} />
          ))}
        <div className="music-np-top">
          {back && <BackButton className="music-np-back" />}
          <p className="music-np-label">
            {current && <NowPlayingMark playing={player.playing} />}
            now playing
            {player.queue.length > 0 && (
              <span className="music-np-count">
                {" "}
                {player.position + 1} of {player.queue.length}
              </span>
            )}
          </p>
          {!back && (
            <RouterLink to="/" className="music-text-link music-np-home">
              Music home
            </RouterLink>
          )}
        </div>

        {current ? (
          <section className="music-np-info" aria-label="Current song">
            <AlbumArt album={albumOf(current)} className="music-np-art" />
            <div className="music-np-text">
              <RouterLink
                to="/artist/$artistId"
                params={{ artistId: current.artistId }}
                className="music-np-artist"
                data-metro-focus="np-artist"
              >
                {artistOf(current).name}
              </RouterLink>
              <h1 className="music-np-title" tabIndex={-1} data-metro-page-heading="">
                {current.title}
              </h1>
              <RouterLink
                to="/album/$albumId"
                params={{ albumId: current.albumId }}
                className="music-np-album"
                data-metro-focus="np-album"
              >
                {albumOf(current).title} <span aria-hidden="true">•</span> {albumOf(current).year}
              </RouterLink>
            </div>
          </section>
        ) : (
          <section className="music-np-info music-np-info--empty" aria-label="Nothing playing">
            <h1 className="music-np-title" tabIndex={-1} data-metro-page-heading="">
              Nothing is playing
            </h1>
            <RouterLink to="/collection" search={{ view: "albums" }} className="music-text-link">
              Pick something from my music
            </RouterLink>
          </section>
        )}

        <section className="music-np-transport" aria-label="Playback">
          {player.loading && (
            <ProgressBar indeterminate aria-label="Getting the song ready" className="music-np-loading" />
          )}
          {player.error && (
            <p className="music-np-error" role="alert">
              {player.error}
            </p>
          )}
          {current && <Seek track={current} />}
          <div className="music-np-buttons">
            <IconButton
              icon="shuffle"
              label="Shuffle"
              showLabel
              aria-pressed={player.shuffle}
              className="music-np-button"
              onClick={() => player.setShuffle(!player.shuffle)}
            />
            <IconButton
              icon="skip-back"
              label="Previous"
              showLabel
              disabled={!current}
              className="music-np-button"
              onClick={player.previous}
            />
            <IconButton
              icon={canPause ? "pause" : "play"}
              label={canPause ? "Pause" : "Play"}
              showLabel
              disabled={!current}
              className="music-np-button music-np-play"
              onClick={player.toggle}
            />
            <IconButton
              icon="skip-forward"
              label="Next"
              showLabel
              disabled={!current || (lastPosition && player.repeat === "off")}
              className="music-np-button"
              onClick={player.next}
            />
            <IconButton
              icon={player.repeat === "one" ? "repeat-one" : "repeat"}
              label={player.repeat === "one" ? "Repeat one" : "Repeat"}
              showLabel
              aria-pressed={player.repeat !== "off"}
              className="music-np-button"
              onClick={player.cycleRepeat}
            />
            <Volume />
          </div>
        </section>

        {upNext.length > 0 && (
          <section className="music-np-next" aria-labelledby="music-np-next-title">
            <h2 id="music-np-next-title" className="music-np-next-title">
              up next
            </h2>
            <ol className="music-np-next-list">
              {upNext.map((track, index) => {
                const position = player.position + 1 + index;
                return (
                  <li key={`${track.id}-${position}`}>
                    <button
                      type="button"
                      className="music-np-next-item metro-press"
                      onClick={() => player.playAt(position)}
                    >
                      <AlbumArt album={albumOf(track)} className="music-np-next-art" />
                      <span className="music-np-next-text">
                        <span className="music-tile-title">{track.title}</span>
                        <span className="music-tile-subtitle">{artistOf(track).name}</span>
                      </span>
                      <span className="music-np-next-time">{duration(track.seconds)}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </main>
    </MetroProvider>
  );
}
