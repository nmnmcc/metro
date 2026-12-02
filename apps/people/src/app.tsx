import { AppBar, AppBarButton, CharmsBar, ShellProvider, ToastRegion } from "@nmnmcc/metro";
import { useRef, useState } from "react";
import type { ComponentProps, ReactElement, RefObject } from "react";

import { ContactPage } from "./contact.js";
import { EditPage } from "./edit.js";
import { HomePage } from "./home.js";
import { MePage } from "./me.js";
import { AlbumPage, LinkPage, SearchPage } from "./pages.js";
import { NavigationProvider, href, useNavigation } from "./router.js";
import { SettingsHost, ThemedProvider } from "./settings.js";
import { WhatsNewPage } from "./whats-new.js";

import "./people.css";

type FeedNetwork = ComponentProps<typeof WhatsNewPage>["network"];

function Screen({
  pageRef,
  feedNetwork,
  onFeedNetworkChange,
}: {
  pageRef: RefObject<HTMLElement | null>;
  feedNetwork: FeedNetwork;
  onFeedNetworkChange: (network: FeedNetwork) => void;
}): ReactElement {
  const { route } = useNavigation();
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
      return <WhatsNewPage pageRef={pageRef} network={feedNetwork} onNetworkChange={onFeedNetworkChange} />;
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
    <AppBar label="Navigation" edge="top" triggerLabel="Show navigation" triggerPlacement="corner">
      <AppBarButton
        icon="people"
        label="People"
        aria-current={current === "home" ? "page" : undefined}
        href={href.home}
      />
      <AppBarButton
        icon="notification"
        label="What's new"
        aria-current={current === "whats-new" ? "page" : undefined}
        href={href.whatsNew}
      />
      <AppBarButton icon="contact" label="Me" aria-current={current === "me" ? "page" : undefined} href={href.me} />
    </AppBar>
  );
}

function Screens({ pageRef }: { pageRef: RefObject<HTMLElement | null> }): ReactElement {
  const navigation = useNavigation();
  const [feedNetwork, setFeedNetwork] = useState<FeedNetwork>(null);
  return (
    <div className="people-screens" onClick={navigation.onClick}>
      <Screen key={navigation.key} pageRef={pageRef} feedNetwork={feedNetwork} onFeedNetworkChange={setFeedNetwork} />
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
