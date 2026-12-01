import { createRoute } from "@tanstack/react-router";

import { ArticlePage } from "../pages/article.js";
import { DestinationsPage } from "../pages/destinations.js";
import { FlightsPage, validateFlightSearch } from "../pages/flights.js";
import { HomePage } from "../pages/home.js";
import { HotelsPage, validateHotelSearch } from "../pages/hotels.js";
import { PanoramaViewerPage } from "../pages/panorama-viewer.js";
import { PanoramasPage } from "../pages/panoramas.js";
import { rootRoute } from "../root.js";

export const browseRoutes = [
  createRoute({ getParentRoute: () => rootRoute, path: "/", component: HomePage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/destinations", component: DestinationsPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/panoramas", component: PanoramasPage }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "/flights",
    validateSearch: validateFlightSearch,
    component: FlightsPage,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "/hotels",
    validateSearch: validateHotelSearch,
    component: HotelsPage,
  }),
  createRoute({ getParentRoute: () => rootRoute, path: "/panorama/$id", component: PanoramaViewerPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/article/$id", component: ArticlePage }),
] as const;
