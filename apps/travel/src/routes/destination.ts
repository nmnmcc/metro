import { createRoute } from "@tanstack/react-router";

import { DestinationPage } from "../pages/destination.js";
import { GuidePage } from "../pages/guide.js";
import { PhotoViewerPage, validatePhotoSearch } from "../pages/photo-viewer.js";
import { PhotosPage } from "../pages/photos.js";
import { PlacePage } from "../pages/place.js";
import { PlacesPage } from "../pages/places.js";
import { rootRoute } from "../root.js";

export const destinationRoutes = [
  createRoute({ getParentRoute: () => rootRoute, path: "/destination/$id", component: DestinationPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/destination/$id/photos", component: PhotosPage }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "/destination/$id/viewer",
    validateSearch: validatePhotoSearch,
    component: PhotoViewerPage,
  }),
  createRoute({ getParentRoute: () => rootRoute, path: "/destination/$id/guide", component: GuidePage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/destination/$id/$kind", component: PlacesPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/destination/$id/$kind/$place", component: PlacePage }),
] as const;
