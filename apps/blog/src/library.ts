import { photo } from "@metro-demo/photos";

import cityPassage from "./images/city-passage.jpg";
import { posts } from "./posts.js";

export interface Section {
  readonly heading?: string;
  readonly paragraphs: readonly string[];
}

export type Thumbnail =
  | "city-passage"
  | "architecture"
  | "city"
  | "coast"
  | "concert"
  | "desert"
  | "flowers"
  | "forest"
  | "interior"
  | "mountain"
  | "night"
  | "ocean"
  | "rain"
  | "record"
  | "storm"
  | "studio"
  | "sunrise";

export const thumbnails: readonly Thumbnail[] = [
  "city-passage",
  "architecture",
  "city",
  "coast",
  "concert",
  "desert",
  "flowers",
  "forest",
  "interior",
  "mountain",
  "night",
  "ocean",
  "rain",
  "record",
  "storm",
  "studio",
  "sunrise",
];

export function thumbnailUrl(name: Thumbnail): string {
  return name === "city-passage" ? cityPassage : photo(name);
}

export interface SavedItem {
  readonly id: string;
  readonly title: string;
  readonly source: string;
  readonly url: string;
  readonly description: string;
  readonly image: Thumbnail | null;
  readonly savedAt: number;
  readonly deletedAt: number | null;
  readonly categories: readonly string[];
  readonly sections: readonly Section[];
}

export interface Category {
  readonly id: string;
  readonly name: string;
}

interface Seed {
  readonly id: string;
  readonly title: string;
  readonly source: string;
  readonly url: string;
  readonly description: string;
  readonly image: Thumbnail | null;
  /** Hours before the first launch. */
  readonly saved: number;
  /** Hours before the first launch, for items that start in Recently deleted. */
  readonly deleted?: number;
  readonly categories?: readonly string[];
  readonly sections?: readonly Section[];
  readonly post?: string;
}

const hour = 3_600_000;

export const seedCategories: readonly Category[] = [
  { id: "weekend", name: "Weekend reads" },
  { id: "kitchen", name: "Kitchen" },
  { id: "places", name: "Places and design" },
];

function postSections(slug: string): readonly Section[] {
  return posts.find((post) => post.slug === slug)?.sections ?? [];
}

const seeds: readonly Seed[] = [
  {
    id: "quieter-way",
    title: "A quieter way through the city",
    source: "Slow Streets",
    url: "https://slowstreets.example/a-quieter-way-through-the-city",
    description: "A walk through side streets, shaded passages, and the places between familiar destinations.",
    image: "city-passage",
    saved: 1.2,
    categories: ["weekend", "places"],
    post: "a-quieter-way-through-the-city",
  },
  {
    id: "pot-of-beans",
    title: "Ten quiet minutes with a pot of beans",
    source: "Harbor Kitchen",
    url: "https://harborkitchen.example/ten-quiet-minutes",
    description: "Soak them the night before, salt the water early, and let the pot do almost all of the work.",
    image: null,
    saved: 3.5,
    categories: ["kitchen"],
    sections: [
      {
        paragraphs: [
          "The best pot of beans in this kitchen starts the evening before, with a bowl, a handful of salt, and enough cold water to cover them twice over. By morning they have doubled in size and lost the chalky look they had in the bag.",
          "Drain them, cover them again with fresh water, and add half an onion, a bay leaf, and a long pour of olive oil. Bring the pot to a bare simmer and leave the lid ajar. The beans are ready when five of them taken from the pot are creamy all the way through.",
        ],
      },
      {
        heading: "Salt early",
        paragraphs: [
          "Salting the water from the start seasons each bean through and keeps the skins tender. Taste the broth after an hour. It should be good enough to drink from a cup on its own, and on a cold day it often is.",
        ],
      },
    ],
  },
  {
    id: "late-train",
    title: "Why the late train runs nearly empty",
    source: "Northbound Rail Weekly",
    url: "https://northboundrail.example/late-train",
    description: "The last service of the night keeps the timetable honest, even when only a few people ride it.",
    image: "night",
    saved: 6,
    sections: [
      {
        paragraphs: [
          "At 11:52 the last northbound service leaves the central station with four people aboard. By the third stop it carries two. On paper the train looks like a loss, but the planners who built the timetable see it differently.",
          "A late train is a promise. People who might need it once a month plan their evenings around knowing it will be there, and many of them take the earlier trains because of it. Remove the last service and the evening trains begin to empty too.",
        ],
      },
      {
        heading: "The cost of the last hour",
        paragraphs: [
          "Running the train costs a crew, power, and a station kept lit for a few more hours. Planners weigh that against the riders who would otherwise drive all day. So far the arithmetic has kept the 11:52 on the board.",
        ],
      },
    ],
  },
  {
    id: "small-room",
    title: "The small room outside the door",
    source: "Slow Streets",
    url: "https://slowstreets.example/the-small-room-outside-the-door",
    description: "What stoops, recessed entrances, and covered steps contribute to the street around them.",
    image: "architecture",
    saved: 27,
    categories: ["places"],
    post: "the-small-room-outside-the-door",
  },
  {
    id: "whole-record",
    title: "Listening to a record from start to finish",
    source: "Soundboard Review",
    url: "https://soundboard.example/start-to-finish",
    description: "An album sequenced for two sides asks for forty minutes of attention, and pays it back.",
    image: "record",
    saved: 30,
    categories: ["weekend"],
    sections: [
      {
        paragraphs: [
          "Somebody decided which song opens side two. That choice, made in a small room with a stack of tapes, still shapes how an album feels when it plays in order. Shuffle it and the decision disappears.",
          "Try one album a week from the first track to the last, without skipping. Pay attention to the quiet moment where a side ends. Many records were built around that pause, and the second half often begins with something the first half has been leading toward.",
        ],
      },
    ],
  },
  {
    id: "read-a-storm",
    title: "How to read a storm before it arrives",
    source: "Plain Weather",
    url: "https://plainweather.example/read-a-storm",
    description: "Watch the tops of the clouds, feel for the cooler air, and count the seconds after each flash.",
    image: "storm",
    saved: 74,
    sections: [
      {
        paragraphs: [
          "A summer storm announces itself well before the rain. The tops of the clouds grow tall and hard edged, like heads of cauliflower, and then flatten into an anvil as they reach the top of the lower atmosphere.",
          "When the wind turns and the air suddenly cools, the downdraft is close. Count the seconds between a flash and its thunder and divide by three to estimate the distance in kilometres. Once that number falls below ten, it is time to head indoors.",
        ],
      },
    ],
  },
  {
    id: "field-notebook",
    title: "A field notebook for familiar streets",
    source: "Slow Streets",
    url: "https://slowstreets.example/a-field-notebook-for-familiar-streets",
    description: "A simple way to record what changes on the same block over several visits.",
    image: null,
    saved: 98,
    post: "a-field-notebook-for-familiar-streets",
  },
  {
    id: "quiet-season",
    title: "The quiet season on the coast",
    source: "Tidewater Gazette",
    url: "https://tidewater.example/the-quiet-season",
    description: "After the summer crowds leave, the cliff paths and harbor cafés belong to the people who stay.",
    image: "coast",
    saved: 146,
    categories: ["weekend"],
    sections: [
      {
        paragraphs: [
          "The ferry timetable shrinks to three crossings a day in October, and the town exhales. The cliff path, crowded in August, is empty enough to hear the water working at the rocks below.",
          "This is the season the harbor café opens late and closes early, and the owner has time to talk. Ask about the old lifeboat house and you might hear how the slipway was rebuilt by hand after the winter storms of a few years ago.",
        ],
      },
    ],
  },
  {
    id: "winter-light",
    title: "Rooms that work in winter light",
    source: "Common Room",
    url: "https://commonroom.example/winter-light",
    description: "Pale walls, low lamps and a chair by the window can make the short days feel longer.",
    image: "interior",
    saved: 190,
    categories: ["places"],
    sections: [
      {
        paragraphs: [
          "In the darker months, light arrives low and leaves early. Rooms that feel bright in June can turn gray by three in the afternoon. A few small changes help the daylight go further.",
          "Move the reading chair to the window and turn it so the light falls across the page. Replace one overhead fixture with two or three lamps at different heights. Warm pools of light at the edges of a room make it feel larger than a single bright ceiling.",
        ],
      },
    ],
  },
  {
    id: "seed-heads",
    title: "A gardener's case for leaving the seed heads",
    source: "Allotment Letters",
    url: "https://allotmentletters.example/leave-the-seed-heads",
    description: "Tidy borders look neat in autumn, but the birds and beetles would rather you waited until spring.",
    image: "flowers",
    saved: 240,
    sections: [
      {
        paragraphs: [
          "Every autumn the urge arrives to cut everything back. Resist it for a season. The dry stems and seed heads of coneflowers and grasses feed finches through the cold months and shelter insects in their hollow stalks.",
          "Frost on a standing seed head is one of the better sights of a winter morning. Leave the cutting back for the first mild days of spring, when the new growth is already showing at the base.",
        ],
      },
    ],
  },
  {
    id: "after-rain",
    title: "A walk after the rain",
    source: "Slow Streets",
    url: "https://slowstreets.example/a-walk-after-the-rain",
    description: "Follow the edges of puddles and awnings to see how a street handles wet weather.",
    image: "rain",
    saved: 314,
    post: "a-walk-after-the-rain",
  },
  {
    id: "low-volume",
    title: "Mixing at low volume",
    source: "Soundboard Review",
    url: "https://soundboard.example/mixing-at-low-volume",
    description: "Turn the speakers down until conversation is comfortable, and the balance of a song tells the truth.",
    image: "studio",
    saved: 410,
    sections: [
      {
        paragraphs: [
          "Loud playback flatters a mix. Everything sounds full, the bass feels heavy, and small problems hide under the volume. Turn it down until you could talk over it and those problems step forward.",
          "If the vocal disappears at low volume, it is too quiet. If the kick drum is the only thing you can hear, it is too loud. Engineers who work this way take fewer breaks and make fewer changes they later undo.",
        ],
      },
    ],
  },
  {
    id: "dunes",
    title: "Crossing the dunes at first light",
    source: "The Long Way Round",
    url: "https://longwayround.example/dunes-at-first-light",
    description: "Start before sunrise, follow the ridges, and carry twice the water you think you will need.",
    image: "desert",
    saved: 580,
    categories: ["weekend"],
    sections: [
      {
        paragraphs: [
          "The sand is firm and cool for the first two hours of the day. Walk along the crests, where the wind has packed the surface, rather than across the soft slopes between them.",
          "By mid morning the light flattens the shapes of the dunes and the heat begins to rise. Plan to be back in shade by then, and let the long shadows of the evening bring you out again.",
        ],
      },
    ],
  },
  {
    id: "bench",
    title: "What a bench can tell you",
    source: "Slow Streets",
    url: "https://slowstreets.example/what-a-bench-can-tell-you",
    description: "Take a seat to see how shade, orientation, and room for company change an ordinary block.",
    image: null,
    saved: 790,
    categories: ["places"],
    post: "what-a-bench-can-tell-you",
  },
  {
    id: "tide-pools",
    title: "What the tide pools keep",
    source: "Tidewater Gazette",
    url: "https://tidewater.example/tide-pools",
    description: "Twice a day the sea leaves small worlds behind among the rocks. Here is how to look without harm.",
    image: "ocean",
    saved: 1080,
    sections: [
      {
        paragraphs: [
          "Check the tide table and arrive an hour before low water. Step only on bare rock, and turn any stone you lift back exactly as you found it, with the same side facing up.",
          "Look slowly. Anemones close when they sense a shadow, and crabs wait until you have been still for a minute before they move again. The longer you stay, the more of the pool comes to life.",
        ],
      },
    ],
  },
  {
    id: "forest-floor",
    title: "The slow work of a forest floor",
    source: "Trailhead Journal",
    url: "https://trailheadjournal.example/forest-floor",
    description: "Fallen needles, fungi and fog turn a fallen trunk back into soil over a lifetime.",
    image: "forest",
    saved: 1250,
    sections: [
      {
        paragraphs: [
          "A fallen spruce can take sixty years to disappear. In the first few, beetles open channels under the bark. Fungi follow, softening the wood until mosses and seedlings can root along its length.",
          "On a foggy morning, those nurse logs are the greenest things in the forest. Stay on the trail beside them; a single footstep can crush years of slow work.",
        ],
      },
    ],
  },
  {
    id: "tree-line",
    title: "Above the tree line",
    source: "Trailhead Journal",
    url: "https://trailheadjournal.example/above-the-tree-line",
    description: "Where the forest gives way to rock, the weather changes faster and the views open wide.",
    image: "mountain",
    saved: 1700,
    sections: [
      {
        paragraphs: [
          "The last stunted pines mark the point where the trail stops being a walk in the woods. Above them, the wind has nothing to slow it and the clouds can close in within minutes.",
          "Pack a warm layer even on a clear day, and set a turnaround time before you leave the trees. The summit will still be there next time.",
        ],
      },
    ],
  },
  {
    id: "wet-week-soup",
    title: "Soup for a wet week",
    source: "Harbor Kitchen",
    url: "https://harborkitchen.example/soup-for-a-wet-week",
    description: "One big pot on Sunday, a different garnish every night, and lunch is settled until Friday.",
    image: null,
    saved: 2300,
    categories: ["kitchen"],
    sections: [
      {
        paragraphs: [
          "Start with leeks softened slowly in butter, then add potatoes, a parsnip, and enough stock to cover. Simmer until everything gives way under a spoon and blend half of it, leaving the rest in pieces.",
          "On Monday, add a spoon of mustard. On Tuesday, grated cheese. By Thursday the soup has thickened in the fridge and wants a splash of milk and a handful of greens stirred in at the end.",
        ],
      },
    ],
  },
  {
    id: "harbor-sunrise",
    title: "Sunrise from the harbor wall",
    source: "The Long Light",
    url: "https://thelonglight.example/harbor-sunrise",
    description: "Ten mornings photographing the same horizon, and what changed between them.",
    image: "sunrise",
    saved: 400,
    deleted: 30,
    sections: [
      {
        paragraphs: [
          "For ten mornings in a row, the camera went to the same spot on the harbor wall with the same lens. Some days the sun rose into clear sky; on others it never showed at all.",
          "Laid side by side, the frames tell a story about weather more than light. The best of them came on the morning that looked least promising at five o'clock.",
        ],
      },
    ],
  },
];

/** Builds the first-launch library, with save times counted back from `now`. */
export function seedItems(now: number): SavedItem[] {
  return seeds.map((seed) => ({
    id: seed.id,
    title: seed.title,
    source: seed.source,
    url: seed.url,
    description: seed.description,
    image: seed.image,
    savedAt: Math.round(now - seed.saved * hour),
    deletedAt: seed.deleted === undefined ? null : Math.round(now - seed.deleted * hour),
    categories: seed.categories ?? [],
    sections: seed.post ? postSections(seed.post) : (seed.sections ?? []),
  }));
}
