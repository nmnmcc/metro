import { AppBar, AppBarButton, CharmsBar, ShellProvider, ToastRegion } from "@nmnmcc/metro";
import { useRef } from "react";
import type { ReactElement, RefObject } from "react";

import { ContactPage } from "./contact.js";
import { EditPage } from "./edit.js";
import { HomePage } from "./home.js";
import { MePage } from "./me.js";
import { AlbumPage, LinkPage, SearchPage } from "./pages.js";
import { NavigationProvider, href, useNavigation } from "./router.js";
import type { Route } from "./router.js";
import { SettingsHost, ThemedProvider } from "./settings.js";
import { WhatsNewPage } from "./whats-new.js";

import "./people.css";

function Screen({ route, pageRef }: { route: Route; pageRef: RefObject<HTMLElement | null> }): ReactElement {
  switch (route.name) {
    case "home":
      return (
        <>
          <title>People</title>
          <HomePage pageRef={pageRef} />
        </>
      );
    case "contact":
      return <ContactPage id={route.id} pageRef={pageRef} />;
    case "edit":
      return <EditPage id={route.id} pageRef={pageRef} />;
    case "new":
      return <EditPage id={null} pageRef={pageRef} />;
    case "link":
      return <LinkPage id={route.id} pageRef={pageRef} />;
    case "whats-new":
      return <WhatsNewPage pageRef={pageRef} />;
    case "me":
      return <MePage pageRef={pageRef} />;
    case "search":
      return <SearchPage query={route.query} pageRef={pageRef} />;
    case "album":
      return <AlbumPage id={route.id} index={route.index} pageRef={pageRef} />;
  }
}

function NavBar(): ReactElement {
  const navigation = useNavigation();
  const current = navigation.route.name;
  return (
    <AppBar label="Navigation" edge="top" triggerLabel="Show navigation" className="people-nav-bar">
      <AppBarButton
        icon="people"
        label="People"
        aria-current={current === "home" ? "page" : undefined}
        onClick={() => navigation.navigate(href.home)}
      />
      <AppBarButton
        icon="notification"
        label="What's new"
        aria-current={current === "whats-new" ? "page" : undefined}
        onClick={() => navigation.navigate(href.whatsNew)}
      />
      <AppBarButton
        icon="contact"
        label="Me"
        aria-current={current === "me" ? "page" : undefined}
        onClick={() => navigation.navigate(href.me)}
      />
    </AppBar>
  );
}

function Screens({ pageRef }: { pageRef: RefObject<HTMLElement | null> }): ReactElement {
  const navigation = useNavigation();
  return (
    <div className="people-screens" onClick={navigation.onClick}>
      <Screen key={navigation.key} route={navigation.route} pageRef={pageRef} />
      <NavBar />
    </div>
  );
}

export function App(): ReactElement {
  const pageRef = useRef<HTMLElement>(null);
  return (
    <ThemedProvider>
      <ShellProvider appName="People">
        <NavigationProvider pageRef={pageRef}>
          <SettingsHost>
            <Screens pageRef={pageRef} />
            <CharmsBar />
            <ToastRegion />
          </SettingsHost>
        </NavigationProvider>
      </ShellProvider>
    </ThemedProvider>
  );
}
