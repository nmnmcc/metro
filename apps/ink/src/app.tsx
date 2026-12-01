import { CharmsBar, MetroProvider, ShellProvider, ToastRegion, useCharms } from "@nmnmcc/metro";
import { Suspense, startTransition, useCallback, useEffect, useState } from "react";
import type { ReactElement } from "react";

import { BRAND } from "./brand.js";
import { field } from "./field.js";
import { Home, loadPaintings } from "./home.js";
import { PaintingView } from "./painting-view.js";
import { usePreferences } from "./preferences.js";
import { SettingsPanes } from "./settings.js";
import type { SettingsPage } from "./settings.js";
import { onPaintingsChanged, persistStorage } from "./store.js";

type Route = { readonly view: "home" } | { readonly view: "painting"; readonly id: string };

function readRoute(): Route {
  const match = /^#\/painting\/([\w-]+)$/u.exec(location.hash);
  return match?.[1] ? { view: "painting", id: match[1] } : { view: "home" };
}

function Paint(): ReactElement {
  const [route, setRoute] = useState(readRoute);
  const [settings, setSettings] = useState<SettingsPage | null>(null);
  const [listing, setListing] = useState(loadPaintings);

  useEffect(
    () =>
      onPaintingsChanged(() => {
        startTransition(() => setListing(loadPaintings()));
      }),
    [],
  );
  const charms = useCharms({
    settings: {
      entries: [
        { id: "options", label: "Options", onSelect: () => setSettings("options") },
        { id: "about", label: "About", onSelect: () => setSettings("about") },
        { id: "privacy", label: "Privacy", onSelect: () => setSettings("privacy") },
      ],
      permissions: ["persistent-storage"],
    },
  });

  useEffect(() => {
    const sync = (): void => setRoute(readRoute());
    window.addEventListener("popstate", sync);
    persistStorage();
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const open = useCallback((id: string) => {
    history.pushState({ painting: id }, "", `#/painting/${id}`);
    setRoute({ view: "painting", id });
  }, []);

  const home = useCallback(() => {
    if (typeof field(history.state, "painting") === "string") {
      history.back();
      return;
    }
    history.replaceState(null, "", `${location.pathname}${location.search}`);
    setRoute({ view: "home" });
  }, []);

  return (
    <>
      {route.view === "home" ? (
        <Suspense fallback={null}>
          <Home listing={listing} onOpen={open} />
        </Suspense>
      ) : (
        <PaintingView key={route.id} id={route.id} onHome={home} onOpen={open} />
      )}
      <SettingsPanes
        page={settings}
        onClose={() => setSettings(null)}
        onBack={(invoker) => {
          setSettings(null);
          charms.invoke("settings", invoker ?? undefined);
        }}
      />
    </>
  );
}

export function App(): ReactElement {
  const { theme } = usePreferences();
  return (
    <MetroProvider theme={theme} accent={BRAND} platform="auto" className="paint-app">
      <ShellProvider appName="Paint">
        <Paint />
        <CharmsBar />
        <ToastRegion appName="Paint" />
      </ShellProvider>
    </MetroProvider>
  );
}
