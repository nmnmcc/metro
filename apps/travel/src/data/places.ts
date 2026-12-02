import type { Destination } from "./destinations.js";
import { seeded } from "./destinations.js";
import type { PhotoKey, Picture } from "./photos.js";

export type PlaceKind = "attractions" | "hotels" | "restaurants";

export interface Place {
  readonly id: string;
  readonly kind: PlaceKind;
  readonly name: string;
  /** Category line: "Museum", "Boutique hotel", "Seafood". */
  readonly category: string;
  readonly picture: Picture;
  /** 1–5 in half steps. */
  readonly rating: number;
  readonly reviews: number;
  /** 1–4. */
  readonly price: number;
  readonly description: string;
  readonly address: string;
  readonly phone: string;
  readonly hours: string;
  /** Distance from the center in kilometers. */
  readonly distance: number;
  /** Position on the stylized map, 0–1. */
  readonly x: number;
  readonly y: number;
  /** Price per night in US dollars (hotels). */
  readonly nightly: number;
}

interface Template {
  readonly name: string;
  readonly category: string;
  readonly description: string;
  readonly photos: readonly PhotoKey[];
}

const attractions: readonly Template[] = [
  {
    name: "Old Town",
    category: "Historic district",
    description: "Cobbled lanes, small squares and centuries-old houses that are best explored without a plan.",
    photos: ["architecture", "city"],
  },
  {
    name: "Harbor Promenade",
    category: "Waterfront",
    description: "A long walk beside the water with cafés, street performers and views of the boats coming in.",
    photos: ["coast", "sunrise"],
  },
  {
    name: "National Museum",
    category: "Museum",
    description: "Art and objects that tell the story of the region, from early settlers to the present day.",
    photos: ["interior", "architecture"],
  },
  {
    name: "Botanical Garden",
    category: "Garden",
    description: "Glasshouses, shaded paths and plants from every climate, with a quiet café by the pond.",
    photos: ["flowers", "forest"],
  },
  {
    name: "Central Market",
    category: "Market",
    description: "Stalls piled with local produce, spices and street food. Arrive early for the best choice.",
    photos: ["city", "flowers"],
  },
  {
    name: "Summit Lookout",
    category: "Viewpoint",
    description: "A short, steep climb rewarded by a panorama over the whole area. Best at sunset.",
    photos: ["mountain", "seceda"],
  },
  {
    name: "Cathedral Square",
    category: "Landmark",
    description: "The grand heart of the city, framed by arcades and dominated by a soaring bell tower.",
    photos: ["architecture", "night"],
  },
  {
    name: "Coastal Trail",
    category: "Hiking",
    description: "A marked path along the cliffs with hidden coves, birdlife and places to swim in summer.",
    photos: ["coast", "madeira"],
  },
  {
    name: "Riverside Park",
    category: "Park",
    description: "Lawns, playgrounds and bicycle paths beside the river, busy with picnics on weekends.",
    photos: ["forest", "rain"],
  },
  {
    name: "Contemporary Art Center",
    category: "Gallery",
    description: "Changing exhibitions in a converted warehouse, with a rooftop terrace and a design shop.",
    photos: ["interior", "studio"],
  },
  {
    name: "Night Market",
    category: "Market",
    description: "After dark the square fills with food stalls, music and craft sellers until late.",
    photos: ["night", "concert"],
  },
  {
    name: "Castle Hill",
    category: "Fortress",
    description: "Ramparts and towers above the town, with a small museum of armor and maps.",
    photos: ["architecture", "storm"],
  },
  {
    name: "Lighthouse Point",
    category: "Viewpoint",
    description: "A white lighthouse on the headland, the best place to watch storms roll in from the sea.",
    photos: ["storm", "ocean"],
  },
  {
    name: "Concert Hall",
    category: "Performing arts",
    description: "An acclaimed hall with a full program of orchestral, jazz and folk music.",
    photos: ["concert", "interior"],
  },
  {
    name: "Sand Dunes",
    category: "Nature reserve",
    description: "Shifting dunes that glow orange at dawn. Guided walks leave from the visitor center.",
    photos: ["desert", "sunrise"],
  },
  {
    name: "Bamboo Walk",
    category: "Nature trail",
    description: "A shaded path through towering stems that creak and rustle in the wind.",
    photos: ["kyoto", "forest"],
  },
];

const hotels: readonly Template[] = [
  {
    name: "The Harbourside",
    category: "Boutique hotel",
    description: "Bright rooms with balconies over the water, a rooftop bar and breakfast on the terrace.",
    photos: ["interior", "coast"],
  },
  {
    name: "Grand Meridian",
    category: "Luxury hotel",
    description: "A restored landmark with a spa, two restaurants and a concierge who knows every table in town.",
    photos: ["architecture", "interior"],
  },
  {
    name: "Lantern House",
    category: "Guesthouse",
    description: "A family-run house with eight rooms around a quiet courtyard. Homemade breakfast included.",
    photos: ["interior", "flowers"],
  },
  {
    name: "Skyline Suites",
    category: "Apartment hotel",
    description: "Spacious suites with kitchens and city views, close to the metro and the shopping streets.",
    photos: ["city", "night"],
  },
  {
    name: "Cliffside Lodge",
    category: "Lodge",
    description: "Stone cabins above the sea with fireplaces, trails from the door and starry night skies.",
    photos: ["madeira", "mountain"],
  },
  {
    name: "Nomad Hostel",
    category: "Hostel",
    description: "Social, clean and central, with private rooms, dorms, a shared kitchen and walking tours.",
    photos: ["studio", "city"],
  },
  {
    name: "Palm Court Resort",
    category: "Resort",
    description: "Pools, gardens and a private beach, with a kids' club and evening entertainment.",
    photos: ["sunrise", "ocean"],
  },
  {
    name: "Atelier Rooms",
    category: "Design hotel",
    description: "Each room is decorated by a local artist. Bicycles and a record library are free for guests.",
    photos: ["record", "interior"],
  },
  {
    name: "Mill Quarter Inn",
    category: "Inn",
    description: "A converted mill by the river with beamed ceilings, a cozy bar and hearty dinners.",
    photos: ["rain", "architecture"],
  },
  {
    name: "Alpine Rest",
    category: "Mountain hotel",
    description: "Wood-paneled rooms, a sauna with a view and lifts a short walk away.",
    photos: ["seceda", "mountain"],
  },
];

const restaurants: readonly Template[] = [
  {
    name: "Salt & Ember",
    category: "Grill",
    description: "Fish and vegetables cooked over wood, served at long shared tables by the open kitchen.",
    photos: ["night", "interior"],
  },
  {
    name: "Little Orchard",
    category: "Café",
    description: "Pastries, strong coffee and a sunny garden. Weekend brunch fills up fast.",
    photos: ["flowers", "interior"],
  },
  {
    name: "The Tide Table",
    category: "Seafood",
    description: "Whatever came in on the boats this morning, simply grilled and served with local wine.",
    photos: ["coast", "ocean"],
  },
  {
    name: "Copper Pot",
    category: "Regional",
    description: "Slow-cooked stews and family recipes in a cellar dining room with a vaulted ceiling.",
    photos: ["architecture", "interior"],
  },
  {
    name: "Vinyl Bar",
    category: "Bar",
    description: "Small plates, natural wines and a wall of records played start to finish every night.",
    photos: ["record", "concert"],
  },
  {
    name: "Garden Table",
    category: "Vegetarian",
    description: "Seasonal tasting menus built around the restaurant's own kitchen garden.",
    photos: ["flowers", "forest"],
  },
  {
    name: "Rooftop 21",
    category: "Modern",
    description: "Creative dishes and cocktails with a view over the rooftops; reserve for sunset.",
    photos: ["city", "sunrise"],
  },
  {
    name: "Noodle Corner",
    category: "Street food",
    description: "Steaming bowls served from a counter that has been open since early morning for decades.",
    photos: ["rain", "night"],
  },
  {
    name: "Studio Kitchen",
    category: "Tasting menu",
    description: "Twelve seats around a chef's counter and a menu that changes every week.",
    photos: ["studio", "interior"],
  },
  {
    name: "Dune Café",
    category: "Mediterranean",
    description: "Mezze, flatbreads from a clay oven and mint tea on a shaded terrace.",
    photos: ["desert", "flowers"],
  },
];

const streets = ["Market Street", "Harbor Road", "Old Mill Lane", "Station Square", "Garden Row", "Hill Walk"];
const hoursByKind: Readonly<Record<PlaceKind, readonly string[]>> = {
  attractions: ["Open daily 9:00–18:00", "Open daily 10:00–17:00", "Always open", "Tue–Sun 10:00–19:00"],
  hotels: ["Check-in from 15:00", "Check-in from 14:00", "Check-in from 16:00"],
  restaurants: ["Daily 12:00–23:00", "Tue–Sat 18:00–23:30", "Daily 7:00–15:00", "Daily 11:00–22:00"],
};
const templates: Readonly<Record<PlaceKind, readonly Template[]>> = { attractions, hotels, restaurants };
const mapRows: Readonly<Record<PlaceKind, number>> = { attractions: 0, hotels: 1, restaurants: 2 };

function pick<T>(list: readonly T[], random: () => number): T {
  const item = list[Math.floor(random() * list.length)];
  if (item === undefined) throw new Error("Expected a non-empty list.");
  return item;
}

const cache = new Map<string, readonly Place[]>();

export function placesFor(destination: Destination, kind: PlaceKind): readonly Place[] {
  const key = `${destination.id}:${kind}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const random = seeded(key);
  const pool = templates[kind].toSorted(() => random() - 0.5);
  const places = pool.slice(0, kind === "attractions" ? 12 : 9).map((template, index): Place => {
    const nightly = Math.round((60 + random() * 380) / 5) * 5;
    const price = kind === "hotels" ? Math.min(4, 1 + Math.floor(nightly / 110)) : 1 + Math.floor(random() * 4);
    const place = {
      id: `${kind.slice(0, 1)}${index + 1}`,
      kind,
      name: kind === "attractions" && random() < 0.4 ? `${destination.name} ${template.name}` : template.name,
      category: template.category,
      picture: { key: pick(template.photos, random), focus: `${Math.round(random() * 100)}% 50%` },
      rating: Math.round((3 + random() * 2) * 2) / 2,
      reviews: 20 + Math.floor(random() * 2400),
      price,
      description: template.description,
      address: `${1 + Math.floor(random() * 120)} ${pick(streets, random)}, ${destination.name}`,
      phone: `+${10 + Math.floor(random() * 80)} ${100 + Math.floor(random() * 900)} ${1000 + Math.floor(random() * 9000)}`,
      hours: pick(hoursByKind[kind], random),
      distance: Math.round(random() * 60) / 10,
      x: 0.08 + random() * 0.84,
      y: 0.1 + random() * 0.8,
      nightly,
    };
    // Keep the first four places of each kind in separate cells on the overview map.
    if (index < 4) {
      place.x = (index + 0.5 + (place.x - 0.5) * 0.12) / 4;
      place.y = (mapRows[kind] + 0.5 + (place.y - 0.5) * 0.1) / 3;
    }
    return place;
  });
  cache.set(key, places);
  return places;
}

export const placeKinds: readonly { kind: PlaceKind; title: string; singular: string }[] = [
  { kind: "attractions", title: "Attractions", singular: "Attraction" },
  { kind: "hotels", title: "Hotels", singular: "Hotel" },
  { kind: "restaurants", title: "Restaurants", singular: "Restaurant" },
];

export function isPlaceKind(value: string): value is PlaceKind {
  return placeKinds.some((item) => item.kind === value);
}

export function kindTitle(kind: PlaceKind): string {
  return placeKinds.find((item) => item.kind === kind)?.title ?? kind;
}
