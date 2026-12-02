import { CharmsBar, MetroProvider, ShellProvider, ToastRegion, useMetroPlatform } from "@nmnmcc/metro";
import { useRef, useState } from "react";
import type { ReactElement } from "react";

import { useStartCharms } from "./charms.js";
import { Corners } from "./corners.js";
import { Frames, Splash } from "./frames.js";
import { useSession } from "./session.js";
import { SettingsPanes } from "./settings.js";
import type { SettingsPage } from "./settings.js";
import { useStart } from "./store.js";
import { useShortcuts } from "./use-shortcuts.js";
import { Views, useViewSwitch } from "./views.js";

function Shell(): ReactElement {
  const platform = useMetroPlatform();
  const [switcher, setSwitcher] = useState(false);
  const [page, setPage] = useState<SettingsPage | null>(null);
  const settingsBack = useRef<SettingsPage | null>(null);
  const [query, setQuery] = useState("");
  const canSwitch = (): boolean => page === null && charms.pane === null;
  const shortcuts = {
    onStart: (): void => {
      if (!canSwitch()) return;
      setSwitcher(false);
      session.toggle();
    },
    onApps: (): void => {
      if (!canSwitch()) return;
      setSwitcher(false);
      views.show(session.view === "apps" ? "start" : "apps");
    },
    onSwitcher: (): void => {
      if (canSwitch()) setSwitcher((open) => !open);
    },
  };
  const hookFrame = useShortcuts(shortcuts);
  const session = useSession(hookFrame);
  const views = useViewSwitch(session);

  const charms = useStartCharms(session, views, setPage, setQuery);

  return (
    <div className="start-shell" data-platform={platform}>
      <Views session={session} views={views} query={query} onQueryChange={setQuery} />
      <Frames
        running={session.running}
        current={session.current}
        leaving={session.leaving}
        hidden={session.covered ? null : session.splash}
        splash={session.splash}
        layerRef={session.refs.layer}
        frameRef={session.refs.frame}
        onLoad={session.onFrameLoad}
      />
      <Splash id={session.splash} ref={session.refs.splash} frontRef={session.refs.front} />
      <Corners
        running={session.running}
        current={session.current}
        switcherOpen={switcher}
        onSwitcherOpenChange={setSwitcher}
        onStart={session.goStart}
        onSwitch={(id) => session.launch(id)}
      />
      <SettingsPanes
        page={page}
        onPageChange={setPage}
        onBack={(closing) => {
          settingsBack.current = closing;
          setPage(null);
        }}
        onPageClose={(closed) => {
          if (settingsBack.current !== closed) return;
          settingsBack.current = null;
          charms.invoke("settings");
        }}
      />
    </div>
  );
}

const isHex = (value: string): value is `#${string}` => value.startsWith("#");

/** Start: the system theme by default (Options can pick one), and the accent chosen in Personalize. */
export function App(): ReactElement {
  const { theme, personalization } = useStart();
  const accent = isHex(personalization.accent) ? personalization.accent : "cobalt";
  return (
    <MetroProvider theme={theme} accent={accent} platform="auto" className="start-root">
      <ShellProvider appName="Start">
        <Shell />
        <CharmsBar />
        <ToastRegion />
      </ShellProvider>
    </MetroProvider>
  );
}
