import { metroRouterDefaults, readTileLaunch } from "@nmnmcc/metro";
import { createHashHistory, createRouter } from "@tanstack/react-router";

import { findDestination } from "./data/destinations.js";
import { rootRoute } from "./root.js";
import { browseRoutes } from "./routes/browse.js";
import { destinationRoutes } from "./routes/destination.js";

function applyTileLaunch(): void {
  const url = new URL(window.location.href);
  const launch = readTileLaunch(url);
  if (!launch?.id.startsWith("travel-")) return;
  const destination = findDestination(launch.id.slice("travel-".length));
  if (!destination || launch.arguments !== `/destination/${destination.id}`) return;
  url.hash = launch.arguments;
  url.searchParams.delete("metro-tile");
  url.searchParams.delete("metro-arguments");
  window.history.replaceState(window.history.state, "", url);
}

applyTileLaunch();

export const router = createRouter({
  routeTree: rootRoute.addChildren([...browseRoutes, ...destinationRoutes]),
  history: createHashHistory(),
  ...metroRouterDefaults,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
