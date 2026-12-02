import { Frame, metroRouterDefaults } from "@nmnmcc/metro-router";
import { CharmsBar, ShellProvider, ToastRegion } from "@nmnmcc/metro-shell";
import { createHashHistory, createRootRoute, createRoute, createRouter, redirect } from "@tanstack/react-router";
import type { AnyRouter } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactElement } from "react";

import { Compose } from "./compose.js";
import { hasDraft } from "./draft.js";
import { MailView } from "./mail-view.js";
import { validateComposeSearch, validateMailSearch } from "./search.js";
import { MailSettings } from "./settings.js";
import type { SettingsPage } from "./settings.js";
import { newId } from "./store.js";

function Root(): ReactElement {
  const [settings, setSettings] = useState<SettingsPage | null>(null);
  return (
    <ShellProvider
      appName="Mail"
      charms={{
        settings: {
          entries: [
            { id: "accounts", label: "Accounts", onSelect: () => setSettings("accounts") },
            { id: "options", label: "Options", onSelect: () => setSettings("options") },
            { id: "about", label: "About", onSelect: () => setSettings("about") },
            { id: "privacy", label: "Privacy", onSelect: () => setSettings("privacy") },
          ],
          permissions: ["notifications"],
        },
      }}
    >
      <Frame className="mail-frame" />
      <MailSettings page={settings} onPageChange={setSettings} />
      <CharmsBar />
      <ToastRegion />
    </ShellProvider>
  );
}

const rootRoute = createRootRoute({ component: Root });

const listRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  validateSearch: validateMailSearch,
  component: function ListPage() {
    return <MailView pane="list" search={listRoute.useSearch()} />;
  },
});

const foldersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/folders",
  validateSearch: validateMailSearch,
  component: function FoldersPage() {
    return <MailView pane="folders" search={foldersRoute.useSearch()} />;
  },
});

const messageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/message",
  validateSearch: validateMailSearch,
  component: function MessagePage() {
    return <MailView pane="message" search={messageRoute.useSearch()} />;
  },
});

const composeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/compose",
  validateSearch: validateComposeSearch,
  beforeLoad: ({ search }) => {
    if (search.id === "" || (search.id === "new" && !hasDraft(search.id))) {
      redirect({ to: "/compose", search: { ...search, id: newId("draft") }, replace: true, throw: true });
    }
  },
  component: function ComposePage() {
    const search = composeRoute.useSearch();
    return <Compose key={search.id} search={search} />;
  },
});

const mailRouter = createRouter({
  ...metroRouterDefaults,
  history: createHashHistory(),
  routeTree: rootRoute.addChildren([listRoute, foldersRoute, messageRoute, composeRoute]),
});

export const router: AnyRouter = mailRouter;

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof mailRouter;
  }
}
