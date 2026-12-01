import { photo } from "@metro-demo/photos";
import { Button, Hub, HubSection, Icon, RouterLink } from "@nmnmcc/metro";
import { useParams } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactElement } from "react";

import { albumsBy, artistOrder, artists, topSongs } from "../catalog.js";
import { usePageSubject, useSelectionCommands } from "../commands.js";
import { usePlayer } from "../player.js";
import { AlbumTile, EmptyState, MusicPage, TrackList } from "../ui.js";

export function ArtistPage(): ReactElement {
  const { artistId } = useParams({ from: "/artist/$artistId" });
  const artist = artists.get(artistId);
  const player = usePlayer();
  const [selected, setSelected] = useState<readonly string[]>([]);
  usePageSubject(artist ? { kind: "artist", id: artist.id } : null);
  useSelectionCommands(artist ? { trackIds: selected } : null, () => setSelected([]));

  if (!artist) {
    return (
      <MusicPage title="Artist not found">
        <EmptyState title="This artist isn't available." />
      </MusicPage>
    );
  }

  const discography = albumsBy(artist.id);
  const songs = topSongs(artist.id, 6);
  const songIds = songs.map((track) => track.id);
  const related = artistOrder.filter((other) => other.genre === artist.genre && other.id !== artist.id);

  return (
    <MusicPage title={artist.name} hub>
      <Hub label={artist.name} className="music-hub music-artist-hub">
        <HubSection header="about" value="about">
          <div className="music-bio">
            <img src={photo(artist.photos[0] ?? "concert")} alt="" className="music-bio-photo" />
            <p className="music-detail-meta">
              {artist.genre} <span aria-hidden="true">•</span> {artist.origin} <span aria-hidden="true">•</span>{" "}
              {artist.active}
            </p>
            <div className="music-bio-actions">
              <Button variant="accent" onClick={() => player.play(songIds, 0, { shuffle: false })}>
                <Icon name="play" />
                Play top songs
              </Button>
            </div>
          </div>
        </HubSection>
        <HubSection header="top songs" value="top-songs">
          <TrackList
            label={`Top songs by ${artist.name}`}
            items={songs}
            selectedKeys={selected}
            onSelectionChange={setSelected}
            onPlay={(index) => player.play(songIds, index, { shuffle: false })}
            columns={["album"]}
            className="music-artist-songs"
          />
        </HubSection>
        <HubSection header="albums" value="albums">
          <div className="music-artist-albums">
            {discography.map((album) => (
              <AlbumTile key={album.id} album={album} caption="below" />
            ))}
          </div>
        </HubSection>
        <HubSection header="biography" value="biography">
          <div className="music-bio-text">
            {artist.bio.map((paragraph) => (
              <p key={paragraph.slice(0, 24)}>{paragraph}</p>
            ))}
          </div>
        </HubSection>
        {related.length > 0 && (
          <HubSection header={`more ${artist.genre.toLocaleLowerCase()}`} value="related">
            <ul className="music-related">
              {related.map((other) => (
                <li key={other.id}>
                  <RouterLink to="/artist/$artistId" params={{ artistId: other.id }} className="music-related-link">
                    <img src={photo(other.photos[0] ?? "concert")} alt="" loading="lazy" />
                    <span className="music-tile-title">{other.name}</span>
                  </RouterLink>
                </li>
              ))}
            </ul>
          </HubSection>
        )}
      </Hub>
    </MusicPage>
  );
}
