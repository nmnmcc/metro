import { Flyout, GridView, ListView, Page, useMediaQuery, useMetroPlatform } from "@nmnmcc/metro";
import { RiAddLine, RiHome4Line } from "@remixicon/react";
import { useState } from "react";
import type { ReactElement } from "react";

import { WeatherGlyph, sceneFor, scenePhoto } from "./glyphs.js";
import { placeName } from "./home.js";
import { addFavorite, cityOrDefault, conditionName, navigate, observe, temp, usePreferences } from "./model.js";
import { PlaceSearch } from "./place-search.js";

const addKey = "add";

interface PlaceItem {
  readonly id: string;
}

export interface PlacesPageProps {
  readonly now: number;
  readonly selection: readonly string[];
  readonly onSelectionChange: (keys: readonly string[]) => void;
}

/** Favorite places as photo tiles with their current weather, plus a tile to add a place. */
export function PlacesPage({ now, selection, onSelectionChange }: PlacesPageProps): ReactElement {
  const preferences = usePreferences();
  const phone = useMetroPlatform() === "phone";
  const narrow = useMediaQuery("(max-width: 39.99em)") || phone;
  const [adding, setAdding] = useState(false);
  const items: PlaceItem[] = [{ id: preferences.home }, ...preferences.favorites.map((id) => ({ id })), { id: addKey }];

  const renderItem = (item: PlaceItem): ReactElement => {
    if (item.id === addKey) {
      return (
        <div className="wx-place wx-place--add">
          <RiAddLine className="wx-place-add-glyph" aria-hidden="true" focusable="false" />
          <span className="wx-place-name">Add a place</span>
        </div>
      );
    }
    const city = cityOrDefault(item.id);
    const name = placeName(city);
    const observation = observe(city, now);
    const scene = sceneFor(city, observation.condition, observation.night, observation.time.hour);
    return (
      <div className="wx-place-theme metro-on-media">
        <div className="wx-place">
          <img className="wx-place-photo" src={scenePhoto(scene)} alt="" decoding="async" />
          <div className="wx-place-text">
            <span className="wx-place-name">
              {item.id === preferences.home && (
                <>
                  <RiHome4Line className="wx-place-home" aria-hidden="true" focusable="false" />
                  <span className="metro-visually-hidden">Home: </span>
                </>
              )}
              <span className="wx-place-label" title={name}>
                {name}
              </span>
            </span>
            <span className="wx-place-now">
              <span className="wx-place-temp">{temp(observation.temperature, preferences.unit)}</span>
              <WeatherGlyph condition={observation.condition} night={observation.night} className="wx-place-glyph" />
            </span>
            <span className="wx-place-condition">{conditionName(observation.condition, observation.night)}</span>
            <span className="wx-place-range">
              {temp(observation.today.high, preferences.unit)}/{temp(observation.today.low, preferences.unit)}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const shared = {
    "aria-label": "Favorite places",
    items,
    getKey: (item: PlaceItem) => item.id,
    getLabel: (item: PlaceItem) => {
      if (item.id === addKey) return "Add a place";
      const city = cityOrDefault(item.id);
      const observation = observe(city, now);
      return `${placeName(city)}${item.id === preferences.home ? " (Home)" : ""}, ${temp(observation.temperature, preferences.unit)}, ${conditionName(observation.condition, observation.night)}`;
    },
    renderItem,
    selectionMode: "multiple" as const,
    selectedKeys: selection,
    onSelectionChange: (keys: readonly string[]) => onSelectionChange(keys.filter((key) => key !== addKey)),
    onItemClick: (item: PlaceItem) => {
      if (item.id === addKey) setAdding(true);
      else navigate(item.id === preferences.home ? { name: "home" } : { name: "place", id: item.id });
    },
  };

  return (
    <Page
      title="Places"
      appTitle="WEATHER"
      axis={narrow ? "vertical" : "responsive"}
      className="wx-page wx-places-page"
    >
      <title>Places - Weather</title>
      {narrow ? (
        <ListView<PlaceItem> {...shared} className="wx-places-list" />
      ) : (
        <div className="wx-places-grid">
          <GridView<PlaceItem> {...shared} cellWidth={250} cellHeight={160} maxRows={3} />
        </div>
      )}
      <Flyout title="Add a place" placement="full" open={adding} onOpenChange={setAdding} className="wx-place-flyout">
        <PlaceSearch
          label="Place to add"
          onPick={(id) => {
            addFavorite(id);
            setAdding(false);
          }}
        />
      </Flyout>
    </Page>
  );
}
