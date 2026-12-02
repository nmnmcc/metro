import { Button, Icon, RouterLink } from "@nmnmcc/metro";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactElement } from "react";

import { AlbumArt } from "../art.js";
import { albums, artistOf, songCount, totalLength } from "../catalog.js";
import { usePageSubject, useSelectionCommands } from "../commands.js";
import { inCollection, useLibrary } from "../library.js";
import { usePlayer } from "../player.js";
import { EmptyState, MusicPage, TrackList } from "../ui.js";

export function AlbumPage(): ReactElement {
  const { albumId } = useParams({ from: "/album/$albumId" });
  const album = albums.get(albumId);
  const player = usePlayer();
  const library = useLibrary();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<readonly string[]>([]);
  usePageSubject(album ? { kind: "album", id: album.id } : null);
  useSelectionCommands(album ? { trackIds: selected, artistId: album.artistId } : null, () => setSelected([]));

  if (!album) {
    return (
      <MusicPage title="Album not found">
        <EmptyState title="This album isn't available.">
          <RouterLink to="/collection" search={{ view: "albums" }} className="music-text-link">
            Go to my music
          </RouterLink>
        </EmptyState>
      </MusicPage>
    );
  }

  const artist = artistOf(album);
  const ids = album.tracks.map((track) => track.id);
  const owned = inCollection(library, album.id);
  const canResume =
    !player.playing &&
    !player.pending &&
    player.queue.length === ids.length &&
    player.queue.every((track, index) => track.id === ids[index]);

  return (
    <MusicPage title={album.title} className="music-detail-page">
      <div className="music-detail">
        <section className="music-detail-info" aria-label="Album details">
          <AlbumArt album={album} className="music-detail-art" />
          <div className="music-detail-text">
            <RouterLink
              to="/artist/$artistId"
              params={{ artistId: artist.id }}
              className="music-detail-artist"
              data-metro-focus="artist"
            >
              {artist.name}
            </RouterLink>
            <p className="music-detail-meta">
              {album.year} <span aria-hidden="true">•</span> {album.genre} <span aria-hidden="true">•</span>{" "}
              {album.label}
            </p>
            <p className="music-detail-meta">
              {songCount(album.tracks.length)}, {totalLength(album.tracks)}
            </p>
            <p className="music-detail-meta music-detail-status">{owned ? "In my music" : "From the store"}</p>
          </div>
        </section>
        <section className="music-detail-tracks" aria-label="Songs">
          <div className="music-detail-actions">
            <Button
              variant="accent"
              onClick={() => (canResume ? player.toggle() : player.play(ids, 0, { shuffle: false }))}
            >
              <Icon name="play" />
              Play album
            </Button>
            <Button onClick={() => player.enqueue(ids)}>
              <Icon name="playlist" />
              Add to now playing
            </Button>
            <Button onClick={() => void navigate({ to: "/artist/$artistId", params: { artistId: artist.id } })}>
              <Icon name="artist" />
              Explore artist
            </Button>
          </div>
          <TrackList
            label={`Songs on ${album.title}`}
            items={album.tracks}
            selectedKeys={selected}
            onSelectionChange={setSelected}
            onPlay={(index) => player.play(ids, index, { shuffle: false })}
            columns={["number"]}
            className="music-detail-list"
          />
        </section>
      </div>
    </MusicPage>
  );
}
