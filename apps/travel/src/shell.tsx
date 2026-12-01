import {
  AppBar,
  AppBarGroup,
  AppBarNavItem,
  CharmsBar,
  Frame,
  MetroProvider,
  ShellProvider,
  ToastRegion,
  useCharms,
  useMetroPlatform,
} from "@nmnmcc/metro";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";

import { sections } from "./bars.js";
import { Photo } from "./components/tiles.js";
import type { Picture } from "./data/photos.js";
import { usePreferences } from "./preferences.js";
import { SettingsPanes } from "./settings.js";
import type { SettingsEntryId } from "./settings.js";

const navPictures: Readonly<Record<(typeof sections)[number]["to"], Picture>> = {
  "/": { key: "madeira", focus: "40% 50%" },
  "/destinations": { key: "lisbon", focus: "50% 60%" },
  "/panoramas": { key: "seceda", focus: "60% 50%" },
  "/flights": { key: "sunrise", focus: "50% 40%" },
  "/hotels": { key: "interior", focus: "50% 60%" },
};

/** The top navigation bar. Right-click anywhere on the canvas outside text fields shows it with the page's app bar. */
function NavigationBar({ canvasRef }: { canvasRef: RefObject<HTMLElement | null> }): ReactElement | null {
  const navigate = useNavigate();
  const path = useRouterState({ select: (state) => state.location.pathname });
  const phone = useMetroPlatform() === "phone";
  if (phone) return null;
  return (
    <AppBar
      edge="top"
      label="Navigation"
      triggerLabel="Show navigation"
      triggerClassName="travel-nav-trigger"
      triggerPlacement="corner"
      className="travel-nav-bar"
      canvasRef={canvasRef}
    >
      {sections.map((section) => {
        const current = section.to === "/" ? path === "/" : path.startsWith(section.to);
        return (
          <AppBarNavItem
            key={section.to}
            label={section.label}
            image={<Photo picture={navPictures[section.to]} />}
            href={`#${section.to}`}
            current={current}
            onClick={(event) => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              void navigate({ to: section.to });
            }}
          />
        );
      })}
    </AppBar>
  );
}

function Charms({ onSettings }: { onSettings: (entry: SettingsEntryId) => void }): null {
  useCharms({
    settings: {
      entries: [
        { id: "options", label: "Options", onSelect: () => onSettings("options") },
        { id: "about", label: "About", onSelect: () => onSettings("about") },
        { id: "privacy", label: "Privacy statement", onSelect: () => onSettings("privacy") },
      ],
    },
  });
  return null;
}

export function Shell(): ReactElement {
  const canvas = useRef<HTMLDivElement>(null);
  const [settings, setSettings] = useState<SettingsEntryId | null>(null);
  const preferences = usePreferences();

  return (
    <MetroProvider accent="#8a2a8b" theme={preferences.theme} platform="auto" className="travel-app">
      <ShellProvider appName="Travel">
        <AppBarGroup>
          <Charms onSettings={setSettings} />
          <div ref={canvas} className="travel-canvas">
            <Frame className="travel-frame" />
          </div>
          <NavigationBar canvasRef={canvas} />
          <SettingsPanes entry={settings} onEntryChange={setSettings} />
          <CharmsBar />
          <ToastRegion />
        </AppBarGroup>
      </ShellProvider>
    </MetroProvider>
  );
}
