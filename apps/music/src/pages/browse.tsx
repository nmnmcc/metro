import { GridView, ListView, RouterLink, useMediaQuery } from "@nmnmcc/metro";
import { useNavigate, useSearch } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { AlbumArt } from "../art.js";
import { albumList, artistOf, genreFromSlug, genreSlug, genres, newReleases, topAlbums } from "../catalog.js";
import type { Album } from "../catalog.js";
import { EmptyState, MusicPage } from "../ui.js";

export type BrowseList = "new" | "top" | "all";
export const browseLists: readonly BrowseList[] = ["new", "top", "all"];

const titles: Record<BrowseList, string> = { new: "new releases", top: "top albums", all: "all music" };

function source(list: BrowseList): readonly Album[] {
  if (list === "new") return newReleases;
  if (list === "top") return topAlbums;
  return albumList.toSorted((a, b) => b.year - a.year || a.rank - b.rank);
}

export function Browse(): ReactElement {
  const search = useSearch({ from: "/browse" });
  const list = search.list ?? "all";
  const slug = search.genre;
  const navigate = useNavigate();
  const narrow = useMediaQuery("(width < 48em)");
  const genre = genreFromSlug(slug);
  const items = source(list).filter((album) => !genre || album.genre === genre);
  const open = (album: Album): void => void navigate({ to: "/album/$albumId", params: { albumId: album.id } });
  const title = genre ? genre.toLocaleLowerCase() : titles[list];
  const common = {
    "aria-label": title,
    items,
    getKey: (album: Album) => album.id,
    getLabel: (album: Album) => album.title,
    selectionMode: "none" as const,
    onItemClick: open,
  };

  return (
    <MusicPage title={title} className="music-collection-page">
      <div className="music-collection">
        <div className="music-collection-bar">
          <nav className="music-views" aria-label="Lists">
            {browseLists.map((name) => (
              <RouterLink
                key={name}
                to="/browse"
                search={{ list: name, ...(slug ? { genre: slug } : {}) }}
                replace
                className="music-view-link"
                aria-current={name === list ? "page" : undefined}
              >
                {name === "all" ? "all" : name === "new" ? "new" : "top"}
              </RouterLink>
            ))}
          </nav>
          <nav className="music-genre-chips" aria-label="Genres">
            <RouterLink
              to="/browse"
              search={{ list }}
              replace
              className="music-chip"
              aria-current={genre ? undefined : "page"}
            >
              all genres
            </RouterLink>
            {genres.map((name) => (
              <RouterLink
                key={name}
                to="/browse"
                search={{ list, genre: genreSlug(name) }}
                replace
                className="music-chip"
                aria-current={name === genre ? "page" : undefined}
              >
                {name.toLocaleLowerCase()}
              </RouterLink>
            ))}
          </nav>
        </div>
        <div className="music-collection-view">
          {items.length === 0 ? (
            <EmptyState title="Nothing here yet.">
              <RouterLink
                to="/browse"
                search={{ list: "all", ...(slug ? { genre: slug } : {}) }}
                className="music-text-link"
              >
                See all music in this genre
              </RouterLink>
            </EmptyState>
          ) : narrow ? (
            <ListView<Album>
              {...common}
              className="music-list"
              renderItem={(album) => (
                <span className="music-row">
                  <AlbumArt album={album} className="music-row-art" />
                  <span className="music-row-text">
                    <span className="music-cell-title">{album.title}</span>
                    <span className="music-cell-subtitle">{artistOf(album).name}</span>
                  </span>
                </span>
              )}
            />
          ) : (
            <GridView<Album>
              {...common}
              className="music-grid"
              renderItem={(album) => (
                <span className="music-cell">
                  <AlbumArt album={album} className="music-cell-art" />
                  <span className="music-cell-title">{album.title}</span>
                  <span className="music-cell-subtitle">
                    {artistOf(album).name} · {album.year}
                  </span>
                </span>
              )}
            />
          )}
        </div>
      </div>
    </MusicPage>
  );
}
