import { metroRouterDefaults } from "@nmnmcc/metro";
import { createHashHistory, createRootRoute, createRoute, createRouter } from "@tanstack/react-router";

import { ArticlePage } from "./pages/article.js";
import { SourcesPage, TopicsPage } from "./pages/browse.js";
import { SectionPage, SourcePage } from "./pages/collections.js";
import { HomePage } from "./pages/home.js";
import { MyNewsPage } from "./pages/my-news.js";
import { SearchPage } from "./pages/search.js";
import { TopicPage } from "./pages/topic.js";
import { NotFound, Shell } from "./ui/shell.js";

const rootRoute = createRootRoute({ component: Shell, notFoundComponent: NotFound });
const routes = [
  createRoute({ getParentRoute: () => rootRoute, path: "/", component: HomePage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/section/$sectionId", component: SectionPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/article/$articleId", component: ArticlePage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/my-news", component: MyNewsPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/sources", component: SourcesPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/sources/$sourceId", component: SourcePage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/topics", component: TopicsPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/topics/$topicId", component: TopicPage }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "/search",
    component: SearchPage,
    validateSearch: (search: Record<string, unknown>): { q?: string } =>
      typeof search["q"] === "string" ? { q: search["q"].slice(0, 120) } : {},
  }),
] as const;

export const router = createRouter({
  ...metroRouterDefaults,
  history: createHashHistory(),
  routeTree: rootRoute.addChildren(routes),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
