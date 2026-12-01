import { metroRouterDefaults } from "@nmnmcc/metro";
import { createHashHistory, createRouter } from "@tanstack/react-router";

import { rootRoute } from "./root.js";
import { browseRoutes } from "./routes/browse.js";
import { destinationRoutes } from "./routes/destination.js";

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
