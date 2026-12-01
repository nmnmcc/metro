import { photo } from "@metro-demo/photos";
import { Hub, HubSection, RouterLink } from "@nmnmcc/metro";
import { useSearch } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactElement } from "react";

import { useSelectionCommands } from "../commands.js";
import { usePlayer } from "../player.js";
import { search } from "../search.js";
import { AlbumTile, EmptyState, MusicPage, TrackList } from "../ui.js";

export function SearchPage(): ReactElement {
  const { q } = useSearch({ from: "/search" });
  const player = usePlayer();
  const results = search(q);
  const [selected, setSelected] = useState<readonly string[]>([]);
  useSelectionCommands({ trackIds: selected }, () => setSelected([]));
  const total = results.artists.length + results.albums.length + results.songs.length;
  const songIds = results.songs.map((track) => track.id);
  return (
    <MusicPage title={`Results for “${q}”`} hub={total > 0}>
      {total === 0 ? (
        <EmptyState title={`No results for “${q}”.`}>
          <p className="metro-muted">Check the spelling, or search for an artist, album or song.</p>
        </EmptyState>
      ) : (
        <Hub label="Search results" className="music-hub">
          {results.artists.length > 0 && (
            <HubSection header={`artists (${results.artists.length})`} value="artists">
              <ul className="music-related">
                {results.artists.map((artist) => (
                  <li key={artist.id}>
                    <RouterLink to="/artist/$artistId" params={{ artistId: artist.id }} className="music-related-link">
                      <img src={photo(artist.photos[0] ?? "concert")} alt="" loading="lazy" />
                      <span className="music-tile-title">{artist.name}</span>
                    </RouterLink>
                  </li>
                ))}
              </ul>
            </HubSection>
          )}
          {results.albums.length > 0 && (
            <HubSection header={`albums (${results.albums.length})`} value="albums">
              <div className="music-artist-albums">
                {results.albums.map((album) => (
                  <AlbumTile key={album.id} album={album} caption="below" />
                ))}
              </div>
            </HubSection>
          )}
          {results.songs.length > 0 && (
            <HubSection header={`songs (${results.songs.length})`} value="songs">
              <TrackList
                label="Songs"
                items={results.songs}
                selectedKeys={selected}
                onSelectionChange={setSelected}
                onPlay={(index) => player.play(songIds, index, { shuffle: false })}
                columns={["artist"]}
                rows={8}
                className="music-search-songs"
              />
            </HubSection>
          )}
        </Hub>
      )}
    </MusicPage>
  );
}
