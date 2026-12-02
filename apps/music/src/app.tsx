import { Frame, MetroProvider, ShellProvider, metroRouterDefaults } from "@nmnmcc/metro";
import { RouterProvider, createHashHistory, createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { brandColor, useLibrary } from "./library.js";
import {
  AlbumPage,
  ArtistPage,
  Browse,
  Collection,
  Home,
  NowPlaying,
  PlaylistPage,
  SearchPage,
  browseLists,
  collectionSorts,
  collectionViews,
} from "./pages/index.js";
import type { BrowseList, CollectionSort, CollectionView } from "./pages/index.js";
import { PlayerProvider } from "./player.js";
import { MusicShell } from "./shell.js";
import { EmptyState, MusicPage } from "./ui.js";

import "./styles.css";

function MusicRoot(): ReactElement {
  return (
    <PlayerProvider>
      <MusicShell>
        <Frame className="music-frame" />
      </MusicShell>
    </PlayerProvider>
  );
}

function NotFound(): ReactElement {
  return (
    <MusicPage title="Page not found">
      <EmptyState title="This page isn't in Music." />
    </MusicPage>
  );
}

const rootRoute = createRootRoute({ component: MusicRoot, notFoundComponent: NotFound });
const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: Home });
const collectionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/collection",
  component: Collection,
  validateSearch: (search: Record<string, unknown>): { view?: CollectionView; sort?: CollectionSort } => {
    const view = collectionViews.find((option) => option === search["view"]);
    const sort = collectionSorts.find((option) => option === search["sort"]);
    return { ...(view ? { view } : {}), ...(sort ? { sort } : {}) };
  },
});
const albumRoute = createRoute({ getParentRoute: () => rootRoute, path: "/album/$albumId", component: AlbumPage });
const artistRoute = createRoute({ getParentRoute: () => rootRoute, path: "/artist/$artistId", component: ArtistPage });
const playlistRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/playlist/$playlistId",
  component: PlaylistPage,
});
const nowPlayingRoute = createRoute({ getParentRoute: () => rootRoute, path: "/now-playing", component: NowPlaying });
const browseRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/browse",
  component: Browse,
  validateSearch: (search: Record<string, unknown>): { list?: BrowseList; genre?: string } => {
    const list = browseLists.find((option) => option === search["list"]);
    const genre = typeof search["genre"] === "string" ? search["genre"] : undefined;
    return { ...(list ? { list } : {}), ...(genre ? { genre } : {}) };
  },
});
const searchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/search",
  component: SearchPage,
  remountDeps: ({ search }) => search.q,
  validateSearch: (search: Record<string, unknown>): { q: string } => ({
    q: typeof search["q"] === "string" ? search["q"] : "",
  }),
});

const router = createRouter({
  ...metroRouterDefaults,
  history: createHashHistory(),
  routeTree: rootRoute.addChildren([
    homeRoute,
    collectionRoute,
    albumRoute,
    artistRoute,
    playlistRoute,
    nowPlayingRoute,
    browseRoute,
    searchRoute,
  ]),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

export function App(): ReactElement {
  const { preferences } = useLibrary();
  return (
    <MetroProvider theme={preferences.theme} accent={brandColor} platform="auto" className="music-provider">
      <ShellProvider appName="Music">
        <RouterProvider router={router} />
      </ShellProvider>
    </MetroProvider>
  );
}
