import { RouterLink } from "@nmnmcc/metro";
import type { MetroStyle } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import type { Destination } from "../data/destinations.js";
import { seeded } from "../data/destinations.js";
import type { Place, PlaceKind } from "../data/places.js";

const letters: Readonly<Record<PlaceKind, string>> = { attractions: "A", hotels: "H", restaurants: "R" };

function streets(random: () => number): string[] {
  const paths: string[] = [];
  for (let index = 0; index < 9; index++) {
    const y = 30 + index * 62 + random() * 20;
    paths.push(
      `M -10 ${y} C 200 ${y + (random() - 0.5) * 80}, 500 ${y + (random() - 0.5) * 80}, 810 ${y + (random() - 0.5) * 40}`,
    );
  }
  for (let index = 0; index < 11; index++) {
    const x = 20 + index * 75 + random() * 30;
    paths.push(
      `M ${x} -10 C ${x + (random() - 0.5) * 70} 200, ${x + (random() - 0.5) * 70} 380, ${x + (random() - 0.5) * 40} 570`,
    );
  }
  return paths;
}

/** An original stylized street map with numbered pins that open each place. */
export function MapArt({
  destination,
  places,
  linkPins = true,
}: {
  destination: Destination;
  places: readonly Place[];
  linkPins?: boolean;
}): ReactElement {
  const random = seeded(`map-${destination.id}`);
  const river = 120 + random() * 300;
  const coast = random() < 0.5;
  const parks = Array.from({ length: 4 }, () => ({
    cx: 80 + random() * 640,
    cy: 60 + random() * 440,
    rx: 40 + random() * 60,
    ry: 30 + random() * 40,
  }));
  const roads = streets(random);
  return (
    <div className="travel-map">
      <svg className="travel-map-art" viewBox="0 0 800 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="800" height="560" className="travel-map-land" />
        {parks.map((park) => (
          <ellipse key={`${park.cx}-${park.cy}`} {...park} className="travel-map-park" />
        ))}
        {roads.map((d, index) => (
          <path
            key={d}
            d={d}
            className={index % 4 === 0 ? "travel-map-road travel-map-road--major" : "travel-map-road"}
          />
        ))}
        <path
          d={`M -20 ${river} C 180 ${river - 90}, 360 ${river + 120}, 560 ${river + 10} S 760 ${river - 40}, 830 ${river + 30}`}
          className="travel-map-river"
        />
        {coast && <path d="M 640 -10 C 600 160, 700 300, 620 580 L 820 580 L 820 -10 Z" className="travel-map-water" />}
      </svg>
      {!linkPins && (
        <span className="travel-map-name" aria-hidden="true">
          {destination.name}
        </span>
      )}
      <ol className="travel-map-pins" aria-label={`Places on the map of ${destination.name}`}>
        {places.map((place) => {
          const pin = `${letters[place.kind]}${place.id.slice(1)}`;
          const label = `${pin}, ${place.name}, ${place.category}`;
          const position: MetroStyle = {
            "--travel-pin-x": `${place.x * 100}%`,
            "--travel-pin-y": `${place.y * 100}%`,
          };
          const marker = <span className="travel-map-pin-glyph">{pin}</span>;
          return (
            <li key={`${place.kind}-${place.id}`} data-kind={place.kind} style={position}>
              {linkPins ? (
                <RouterLink
                  to="/destination/$id/$kind/$place"
                  params={{ id: destination.id, kind: place.kind, place: place.id }}
                  className="metro-target travel-map-pin"
                  data-metro-focus={`map-${place.kind}-${place.id}`}
                  aria-label={label}
                  title={place.name}
                >
                  {marker}
                </RouterLink>
              ) : (
                <span className="travel-map-pin">
                  <span aria-hidden="true">{marker}</span>
                  <span className="metro-visually-hidden">{label}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
