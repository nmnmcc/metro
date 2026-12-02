import {
  AppBar,
  AppBarButton,
  AppBarMenuItem,
  AppBarNavItem,
  AppBarSeparator,
  CharmsBar,
  Flyout,
  MetroProvider,
  PinTileFlyout,
  ProgressBar,
  ShellProvider,
  enterPage,
  isTilePinned,
  readView,
  restoreView,
  useCharms,
  useMetroPlatform,
  usePinnedTiles,
} from "@nmnmcc/metro";
import type { ViewSnapshot } from "@nmnmcc/metro";
import { RiEarthLine, RiHome4Line, RiMapPin2Line } from "@remixicon/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { defaultForecastView } from "./home.js";
import type { ForecastView } from "./home.js";
import {
  addFavorite,
  cities,
  cityOrDefault,
  navigate,
  removeFavorites,
  routeHref,
  searchCities,
  section,
  setHome,
  setUnit,
  updatePreferences,
  usePreferences,
  useRoute,
} from "./model.js";
import type { Route } from "./model.js";
import { HistoryPage, HomePage, MapsPage, PlacesPage, WorldPage } from "./pages.js";
import { PlaceSearch } from "./place-search.js";
import { WeatherSettings, settingsEntries } from "./settings.js";
import type { SettingsPage } from "./settings.js";

import "./styles.css";

/** The app's brand blue, used for tiles, the settings header and the accent. */
const brand = "#1c7fd6";

function useClock(): readonly [number, () => void, boolean] {
  const [now, setNow] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5 * 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!refreshing) return;
    const timer = window.setTimeout(() => {
      setNow(Date.now());
      setRefreshing(false);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [refreshing]);
  return [now, () => setRefreshing(true), refreshing] as const;
}

/** Shows the indeterminate bar only when a refresh takes longer than half a second. */
function RefreshProgress({ active }: { active: boolean }): ReactElement | null {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setVisible(true), 500);
    return () => {
      window.clearTimeout(timer);
      setVisible(false);
    };
  }, [active]);
  return visible ? <ProgressBar className="wx-refresh" indeterminate aria-label="Updating the forecast" /> : null;
}

/** A navigation bar tile: the page's glyph at the top and its name at the bottom, on the accent color. */
function NavTile({
  icon,
  label,
  current,
  to,
  onSelect,
}: {
  icon: ReactNode;
  label: string;
  current: boolean;
  to: Route;
  onSelect: (route: Route) => void;
}): ReactElement {
  return (
    <AppBarNavItem
      label={label}
      image={<span className="wx-nav-tile-icon">{icon}</span>}
      href={routeHref(to)}
      current={current}
      onClick={(event) => {
        if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        onSelect(to);
      }}
    />
  );
}

function nearestCity(lat: number, lon: number): string {
  let best = cities[0]?.id ?? "seattle";
  let distance = Number.POSITIVE_INFINITY;
  const rad = Math.PI / 180;
  for (const city of cities) {
    const dx = city.lon - lon;
    const dy = city.lat - lat;
    const next =
      Math.sin((dy * rad) / 2) ** 2 + Math.cos(lat * rad) * Math.cos(city.lat * rad) * Math.sin((dx * rad) / 2) ** 2;
    if (next < distance) {
      distance = next;
      best = city.id;
    }
  }
  return best;
}

function Weather(): ReactElement {
  const main = useRef<HTMLDivElement>(null);
  const savedViews = useRef(new Map<string, ViewSnapshot>());
  const rememberView = useCallback((key: string) => {
    if (main.current) savedViews.current.set(key, readView(main.current));
  }, []);
  const { route, key } = useRoute(rememberView);
  const preferences = usePreferences();
  const phone = useMetroPlatform() === "phone";
  const [now, refresh, refreshing] = useClock();
  const [barsOpen, setBarsOpen] = useState(false);
  const [settingsPage, setSettingsPage] = useState<SettingsPage | null>(null);
  const [selection, setSelection] = useState<readonly string[]>([]);
  const [pinOpenFor, setPinOpenFor] = useState<string | null>(null);
  const [changeOpen, setChangeOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [surfaceKey, setSurfaceKey] = useState(key);
  const [forecastViews, setForecastViews] = useState<ReadonlyMap<string, ForecastView>>(() => new Map());
  const pinButton = useRef<HTMLButtonElement>(null);
  // A right-click anywhere on the app (the canvas) opens or closes both bars; a place tile selects itself first.
  const canvas = useRef<HTMLDivElement>(null);
  usePinnedTiles();

  if (surfaceKey !== key) {
    setSurfaceKey(key);
    setBarsOpen(false);
    setSettingsPage(null);
    setSelection([]);
    setPinOpenFor(null);
    setChangeOpen(false);
    setAddOpen(false);
  }

  const charms = useCharms({
    search: {
      placeholder: "Search for a city",
      suggest: (query) => searchCities(query).map((city) => ({ label: city.name, detail: city.area, value: city.id })),
      onSearch: (query) => {
        const [first] = searchCities(query, 1);
        const match = cities.find((city) => city.id === query) ?? first;
        if (match) navigate({ name: "place", id: match.id });
      },
    },
    settings: {
      entries: settingsEntries.map((entry) => ({
        id: entry.id,
        label: entry.label,
        onSelect: () => setSettingsPage(entry.id),
      })),
      permissions: ["geolocation"],
    },
  });

  useLayoutEffect(() => {
    const original = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = original;
    };
  }, []);

  // Restore the page the user left before animating a new page in.
  const previous = useRef(key);
  useLayoutEffect(() => {
    if (previous.current === key) return;
    previous.current = key;
    const root = main.current;
    if (!root) return;
    const saved = savedViews.current.get(key);
    restoreView(root, saved);
    if (saved) return;
    const controller = new AbortController();
    const parts = root.querySelectorAll(
      ":scope > .wx-route > .metro-page > :is(.metro-page-header, .metro-page-content), .wx-home-stage",
    );
    void enterPage(parts, { signal: controller.signal });
    return () => controller.abort();
  }, [key]);

  const visibleSelection =
    route.name === "places"
      ? selection.filter((id) => id === preferences.home || preferences.favorites.includes(id))
      : [];
  if (visibleSelection.length !== selection.length) setSelection(visibleSelection);

  // Automatic location: the nearest known city becomes Home.
  useEffect(() => {
    if (!preferences.autoDetect || !("geolocation" in navigator)) return;
    let active = true;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (active) setHome(nearestCity(position.coords.latitude, position.coords.longitude), { automatic: true });
      },
      () => {
        if (active) updatePreferences((value) => ({ ...value, autoDetect: false }));
      },
      { maximumAge: 600_000, timeout: 10_000 },
    );
    return () => {
      active = false;
    };
  }, [preferences.autoDetect]);

  const go = (next: Route): void => {
    setBarsOpen(false);
    navigate(next);
  };

  const placeId =
    route.name === "place" || route.name === "maps" || route.name === "history" ? route.id : preferences.home;
  const pinTarget =
    route.name === "places"
      ? selection.length === 1
        ? selection[0]
        : undefined
      : section(route) === "home"
        ? placeId
        : undefined;
  const pinCity = pinTarget ? cityOrDefault(pinTarget) : undefined;
  const pinned = pinCity ? isTilePinned(`weather-${pinCity.id}`) : false;
  const pinOpen = pinCity?.id === pinOpenFor;
  const isFavorite = preferences.favorites.includes(placeId);
  const unitLabel = preferences.unit === "F" ? "Change to Celsius" : "Change to Fahrenheit";

  const unitCommand = (
    <AppBarButton
      key="unit"
      icon={<span className="wx-unit-glyph">{preferences.unit === "F" ? "°C" : "°F"}</span>}
      label={unitLabel}
      onClick={() => setUnit(preferences.unit === "F" ? "C" : "F")}
    />
  );
  const refreshCommand = <AppBarButton key="refresh" icon="refresh" label="Refresh" onClick={refresh} />;
  const pinCommand = pinCity && (
    <AppBarButton
      key="pin"
      ref={pinButton}
      icon={pinned ? "unpin" : "pin"}
      label={pinned ? "Unpin from Start" : "Pin to Start"}
      keepOpen
      onClick={() => setPinOpenFor(pinCity.id)}
    />
  );

  let commands: ReactNode[];
  let start: ReactNode[] = [];
  if (route.name === "places") {
    if (selection.length > 0) {
      start = [
        <AppBarButton
          key="remove"
          icon="remove"
          label="Remove"
          disabled={selection.every((id) => id === preferences.home)}
          onClick={() => {
            removeFavorites(selection);
            setSelection([]);
          }}
        />,
        selection.length === 1 && selection[0] !== preferences.home && (
          <AppBarButton
            key="default"
            icon={<RiHome4Line />}
            label="Set as Home"
            onClick={() => {
              const [id] = selection;
              if (id) setHome(id);
              setSelection([]);
            }}
          />
        ),
        pinCommand,
        <AppBarButton key="clear" icon="close" label="Clear selection" onClick={() => setSelection([])} />,
      ];
    }
    commands = [unitCommand, refreshCommand];
  } else if (section(route) === "home") {
    const atHome = route.name === "home" || placeId === preferences.home;
    commands = [
      atHome ? (
        <Flyout
          key="change"
          title="Change Home"
          placement="top"
          open={changeOpen}
          onOpenChange={setChangeOpen}
          className="wx-place-flyout"
          trigger={<AppBarButton icon={<RiHome4Line />} label="Change Home" keepOpen />}
        >
          <PlaceSearch
            label="New Home place"
            onPick={(id) => {
              setHome(id);
              setChangeOpen(false);
              setBarsOpen(false);
              navigate({ name: "home" });
            }}
          />
        </Flyout>
      ) : (
        <AppBarButton key="set-home" icon={<RiHome4Line />} label="Set as Home" onClick={() => setHome(placeId)} />
      ),
      atHome ? (
        <Flyout
          key="add"
          title="Add to Favorites"
          placement="top"
          open={addOpen}
          onOpenChange={setAddOpen}
          className="wx-place-flyout"
          trigger={<AppBarButton icon="favorite" label="Add to Favorites" keepOpen />}
        >
          <PlaceSearch
            label="Place to add"
            onPick={(id) => {
              addFavorite(id);
              setAddOpen(false);
            }}
          />
        </Flyout>
      ) : (
        <AppBarButton
          key="favorite"
          icon="favorite"
          label={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
          onClick={() => (isFavorite ? removeFavorites([placeId]) : addFavorite(placeId))}
        />
      ),
      <AppBarSeparator key="separator" />,
      unitCommand,
      refreshCommand,
      pinCommand,
    ];
  } else {
    commands = [unitCommand, refreshCommand];
  }
  if (phone) {
    commands.push(
      <AppBarMenuItem key="nav-home" label="Home" onClick={() => go({ name: "home" })} />,
      <AppBarMenuItem key="nav-places" label="Places" onClick={() => go({ name: "places" })} />,
      <AppBarMenuItem key="nav-world" label="World Weather" onClick={() => go({ name: "world" })} />,
      ...settingsEntries.map((entry) => (
        <AppBarMenuItem key={entry.id} label={entry.label} onClick={() => setSettingsPage(entry.id)} />
      )),
    );
  }

  let page: ReactElement;
  const forecastKey = `${key}:${placeId}`;
  switch (route.name) {
    case "home":
    case "place":
      page = (
        <HomePage
          key={placeId}
          city={cityOrDefault(placeId)}
          isHome={placeId === preferences.home}
          showBack={route.name === "place"}
          route={route}
          now={now}
          view={forecastViews.get(forecastKey) ?? defaultForecastView}
          onViewChange={(view) => setForecastViews((current) => new Map(current).set(forecastKey, view))}
        />
      );
      break;
    case "places":
      page = <PlacesPage now={now} selection={selection} onSelectionChange={setSelection} />;
      break;
    case "world":
      page = <WorldPage now={now} route={route} />;
      break;
    case "maps":
      page = <MapsPage key={route.id} now={now} route={route} />;
      break;
    case "history":
      page = <HistoryPage key={route.id} now={now} route={route} />;
      break;
  }

  const sticky = pinOpen || changeOpen || addOpen || selection.length > 0;

  return (
    <div ref={canvas} className="wx-app">
      <RefreshProgress active={refreshing} />
      <div ref={main} className="wx-main">
        <div key={route.name === "place" ? "home" : route.name} className="wx-route">
          {page}
        </div>
      </div>

      {!phone && (
        <AppBar
          edge="top"
          label="Navigation"
          className="wx-nav-bar"
          canvasRef={canvas}
          trigger={false}
          open={barsOpen}
          onOpenChange={setBarsOpen}
          sticky={sticky}
          create={
            <div className="wx-nav-search" key="search">
              <PlaceSearch
                label="Search for a place"
                placeholder="Search for a city"
                onPick={(id) => go({ name: "place", id })}
              />
            </div>
          }
        >
          <NavTile
            key="home"
            icon={<RiHome4Line />}
            label="Home"
            current={route.name === "home"}
            to={{ name: "home" }}
            onSelect={go}
          />
          <NavTile
            key="places"
            icon={<RiMapPin2Line />}
            label="Places"
            current={route.name === "places"}
            to={{ name: "places" }}
            onSelect={go}
          />
          <NavTile
            key="world"
            icon={<RiEarthLine />}
            label="World Weather"
            current={route.name === "world"}
            to={{ name: "world" }}
            onSelect={go}
          />
        </AppBar>
      )}

      <AppBar
        label="Weather commands"
        open={barsOpen || (phone ? false : selection.length > 0)}
        onOpenChange={(open) => {
          setBarsOpen(open);
          if (!open && selection.length > 0) setSelection([]);
        }}
        trigger={!phone}
        triggerLabel="Show commands"
        triggerPlacement="corner"
        sticky={sticky}
        focusOnOpen={selection.length === 0}
        start={start}
        status={selection.length > 0 ? `${selection.length} selected` : undefined}
      >
        {commands}
      </AppBar>

      {pinCity && (
        <PinTileFlyout
          open={pinOpen}
          onOpenChange={(open) => {
            if (open) setPinOpenFor(pinCity.id);
            else setPinOpenFor((current) => (current === pinCity.id ? null : current));
          }}
          anchor={pinButton}
          action={pinned ? "unpin" : "pin"}
          tile={{
            id: `weather-${pinCity.id}`,
            name: pinCity.name,
            arguments: pinCity.id,
            background: brand,
          }}
        />
      )}

      <WeatherSettings
        page={settingsPage}
        onClose={() => setSettingsPage(null)}
        onBack={() => {
          setSettingsPage(null);
          charms.invoke("settings");
        }}
      />
      <CharmsBar />
    </div>
  );
}

export default function App(): ReactElement {
  const { theme } = usePreferences();
  return (
    <MetroProvider theme={theme} accent={brand} platform="auto" className="wx">
      <ShellProvider appName="Weather">
        <Weather />
      </ShellProvider>
    </MetroProvider>
  );
}
