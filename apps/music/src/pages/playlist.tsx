import { Button, Icon, RouterLink } from "@nmnmcc/metro";
import { useParams } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactElement } from "react";

import { albums, songCount, tracks, totalLength } from "../catalog.js";
import { usePageSubject, useSelectionCommands } from "../commands.js";
import { playlistTracks, reorderPlaylist, useLibrary } from "../library.js";
import { usePlayer } from "../player.js";
import { EmptyState, Mosaic, MusicPage, TrackList } from "../ui.js";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });

export function PlaylistPage(): ReactElement {
  const { playlistId } = useParams({ from: "/playlist/$playlistId" });
  const library = useLibrary();
  const player = usePlayer();
  const playlist = library.playlists.find((item) => item.id === playlistId);
  const [selected, setSelected] = useState<readonly string[]>([]);
  usePageSubject(playlist ? { kind: "playlist", id: playlist.id } : null);
  const picked = playlist?.entries.filter((entry) => selected.includes(entry.key)) ?? [];
  useSelectionCommands(
    playlist ? { trackIds: picked.map((entry) => entry.trackId), playlist: { id: playlist.id, keys: selected } } : null,
    () => setSelected([]),
  );

  if (!playlist) {
    return (
      <MusicPage title="Playlist not found">
        <EmptyState title="This playlist was deleted or isn't on this device.">
          <RouterLink to="/collection" search={{ view: "playlists" }} className="music-text-link">
            See your playlists
          </RouterLink>
        </EmptyState>
      </MusicPage>
    );
  }

  const list = playlistTracks(playlist);
  const entries = playlist.entries.filter((entry) => tracks.has(entry.trackId));
  const ids = list.map((track) => track.id);
  const covers = [...new Set(list.map((track) => track.albumId))].flatMap((id) => {
    const album = albums.get(id);
    return album ? [album] : [];
  });

  return (
    <MusicPage title={playlist.name} className="music-detail-page">
      <div className="music-detail">
        <section className="music-detail-info" aria-label="Playlist details">
          {covers.length > 0 ? (
            <Mosaic albums={covers} className="music-detail-art" />
          ) : (
            <span className="music-detail-art music-cell-placeholder" aria-hidden="true" />
          )}
          <div className="music-detail-text">
            <p className="music-detail-meta">
              {songCount(list.length)}, {totalLength(list)}
            </p>
            <p className="music-detail-meta">Created {dateFormat.format(playlist.created)}</p>
          </div>
        </section>
        <section className="music-detail-tracks" aria-label="Songs">
          <div className="music-detail-actions">
            <Button
              variant="accent"
              disabled={ids.length === 0}
              onClick={() => player.play(ids, 0, { shuffle: false })}
            >
              <Icon name="play" />
              Play
            </Button>
            <Button disabled={ids.length === 0} onClick={() => player.play(ids, 0, { shuffle: true })}>
              <Icon name="shuffle" />
              Shuffle
            </Button>
            <Button disabled={ids.length === 0} onClick={() => player.enqueue(ids)}>
              <Icon name="playlist" />
              Add to now playing
            </Button>
          </div>
          {list.length === 0 ? (
            <EmptyState title="This playlist is empty.">
              <p className="metro-muted">Select songs or albums, then choose Add to playlist in the app bar.</p>
              <RouterLink to="/collection" search={{ view: "songs" }} className="music-text-link">
                Browse songs
              </RouterLink>
            </EmptyState>
          ) : (
            <TrackList
              label={`Songs in ${playlist.name}`}
              items={list}
              getKey={(_, index) => entries[index]?.key ?? String(index)}
              selectedKeys={selected}
              onSelectionChange={setSelected}
              onPlay={(index) => player.play(ids, index, { shuffle: false })}
              columns={["artist", "album"]}
              reorderable
              onReorder={(keys) =>
                reorderPlaylist(
                  playlist.id,
                  keys.flatMap((key) => entries.filter((entry) => entry.key === key)),
                )
              }
              className="music-detail-list"
            />
          )}
        </section>
      </div>
    </MusicPage>
  );
}
