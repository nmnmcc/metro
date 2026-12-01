import { photo } from "@metro-demo/photos";
import {
  RiCloudy2Line,
  RiCloudyLine,
  RiDrizzleLine,
  RiHailLine,
  RiMistLine,
  RiMoonClearLine,
  RiMoonCloudyLine,
  RiRainyLine,
  RiShowersLine,
  RiSnowyLine,
  RiSunCloudyLine,
  RiSunLine,
  RiThunderstormsLine,
} from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import type { ReactElement } from "react";

import type { City } from "./cities.js";
import type { Condition } from "./forecast.js";

const dayGlyphs: Record<Condition, RemixiconComponentType> = {
  clear: RiSunLine,
  "mostly-sunny": RiSunCloudyLine,
  "partly-cloudy": RiSunCloudyLine,
  "mostly-cloudy": RiCloudyLine,
  cloudy: RiCloudy2Line,
  fog: RiMistLine,
  drizzle: RiDrizzleLine,
  showers: RiShowersLine,
  rain: RiRainyLine,
  thunderstorms: RiThunderstormsLine,
  sleet: RiHailLine,
  flurries: RiSnowyLine,
  snow: RiSnowyLine,
};

/** A one-color condition glyph. Decorative: the condition is always also given as text. */
export function WeatherGlyph({
  condition,
  night = false,
  className,
}: {
  condition: Condition;
  night?: boolean;
  className?: string;
}): ReactElement {
  let Glyph = dayGlyphs[condition];
  if (night && condition === "clear") Glyph = RiMoonClearLine;
  else if (night && (condition === "mostly-sunny" || condition === "partly-cloudy")) Glyph = RiMoonCloudyLine;
  return <Glyph className={className ?? "wx-glyph"} aria-hidden="true" focusable="false" />;
}

type Scene = Parameters<typeof photo>[0];

/** A background photo that matches the sky. */
export function sceneFor(city: City, condition: Condition, night: boolean, hour: number): Scene {
  switch (condition) {
    case "thunderstorms":
      return "storm";
    case "drizzle":
    case "showers":
    case "rain":
    case "sleet":
      return "rain";
    case "flurries":
    case "snow":
      return "mountain";
    case "fog":
      return "forest";
    case "cloudy":
    case "mostly-cloudy":
      return night ? "night" : "ocean";
    case "clear":
    case "mostly-sunny":
    case "partly-cloudy":
      if (night) return "night";
      if (hour < 9 || hour >= 17) return "sunrise";
      if (city.arid) return "desert";
      return condition === "partly-cloudy" ? "mountain" : condition === "clear" ? "coast" : "city";
  }
}

export function scenePhoto(scene: Scene): string {
  return photo(scene);
}
