import type { photo } from "@metro-demo/photos";

export type PhotoName = Parameters<typeof photo>[0];

export type SectionId =
  | "top"
  | "world"
  | "nation"
  | "business"
  | "technology"
  | "science"
  | "entertainment"
  | "sports"
  | "health"
  | "lifestyle";

export interface Section {
  readonly id: SectionId;
  readonly name: string;
  /** Photo that stands for the section in the zoomed-out view and on the phone. */
  readonly photo: PhotoName;
}

export const sections: readonly Section[] = [
  { id: "top", name: "Top Stories", photo: "storm" },
  { id: "world", name: "World", photo: "coast" },
  { id: "nation", name: "Nation", photo: "architecture" },
  { id: "business", name: "Business", photo: "city" },
  { id: "technology", name: "Technology", photo: "studio" },
  { id: "science", name: "Science", photo: "ocean" },
  { id: "entertainment", name: "Entertainment", photo: "concert" },
  { id: "sports", name: "Sports", photo: "sunrise" },
  { id: "health", name: "Health", photo: "forest" },
  { id: "lifestyle", name: "Lifestyle", photo: "interior" },
];

export function findSection(id: string): Section | undefined {
  return sections.find((section) => section.id === id);
}

export type SourceGroup =
  | "Featured"
  | "World"
  | "Business"
  | "Technology"
  | "Science"
  | "Entertainment"
  | "Sports"
  | "Health & Lifestyle";

export const sourceGroups: readonly SourceGroup[] = [
  "Featured",
  "World",
  "Business",
  "Technology",
  "Science",
  "Entertainment",
  "Sports",
  "Health & Lifestyle",
];

/** How a publisher's text wordmark is drawn: typeface, case, weight and the tile it sits on. */
export interface Wordmark {
  readonly face: "serif" | "sans" | "slab" | "condensed";
  readonly upper?: boolean;
  readonly italic?: boolean;
  readonly weight?: 300 | 400 | 600 | 700 | 800;
  readonly tracking?: "tight" | "wide";
  readonly tile: "paper" | "ink" | "accent" | "chrome";
}

export interface Source {
  readonly id: string;
  readonly name: string;
  readonly group: SourceGroup;
  readonly tagline: string;
  readonly wordmark: Wordmark;
}

export const sources: readonly Source[] = [
  {
    id: "harbor-ledger",
    name: "The Harbor Ledger",
    group: "Featured",
    tagline: "The city's paper of record since the first ferry ran.",
    wordmark: { face: "serif", weight: 700, tile: "paper" },
  },
  {
    id: "meridian",
    name: "Meridian Wire",
    group: "Featured",
    tagline: "Breaking news from a newsroom that never closes.",
    wordmark: { face: "sans", upper: true, weight: 800, tracking: "wide", tile: "accent" },
  },
  {
    id: "northfield",
    name: "Northfield Courier",
    group: "Featured",
    tagline: "Regional reporting from the river towns to the ridge.",
    wordmark: { face: "serif", italic: true, weight: 600, tile: "chrome" },
  },
  {
    id: "capital",
    name: "Capital Dispatch",
    group: "Featured",
    tagline: "Politics, policy and the people who make both.",
    wordmark: { face: "slab", upper: true, weight: 700, tile: "ink" },
  },
  {
    id: "lantern",
    name: "The Evening Lantern",
    group: "Featured",
    tagline: "The day's news, read at the end of the day.",
    wordmark: { face: "serif", weight: 400, tile: "paper" },
  },
  {
    id: "atlas",
    name: "Atlas Report",
    group: "World",
    tagline: "Correspondents in forty capitals.",
    wordmark: { face: "condensed", upper: true, weight: 700, tracking: "wide", tile: "ink" },
  },
  {
    id: "crossroads",
    name: "Crossroads International",
    group: "World",
    tagline: "Where borders meet, and stories begin.",
    wordmark: { face: "sans", weight: 300, tile: "chrome" },
  },
  {
    id: "sterling",
    name: "Sterling Business Journal",
    group: "Business",
    tagline: "Markets, companies and the money between them.",
    wordmark: { face: "serif", upper: true, weight: 600, tracking: "wide", tile: "paper" },
  },
  {
    id: "market-street",
    name: "Market Street Weekly",
    group: "Business",
    tagline: "Small business, big ideas.",
    wordmark: { face: "slab", weight: 700, tile: "accent" },
  },
  {
    id: "circuit",
    name: "Circuit Report",
    group: "Technology",
    tagline: "Gadgets, software and the companies behind them.",
    wordmark: { face: "condensed", upper: true, weight: 800, tile: "ink" },
  },
  {
    id: "byteline",
    name: "byteline",
    group: "Technology",
    tagline: "Technology news, explained in plain language.",
    wordmark: { face: "sans", weight: 700, tracking: "tight", tile: "chrome" },
  },
  {
    id: "orbit",
    name: "Orbit Science Weekly",
    group: "Science",
    tagline: "Discoveries from the sea floor to the stars.",
    wordmark: { face: "sans", upper: true, weight: 300, tracking: "wide", tile: "ink" },
  },
  {
    id: "fathom",
    name: "Field & Fathom",
    group: "Science",
    tagline: "Nature, climate and the scientists in the field.",
    wordmark: { face: "serif", italic: true, weight: 400, tile: "paper" },
  },
  {
    id: "marquee",
    name: "Marquee",
    group: "Entertainment",
    tagline: "Film, music and the stage.",
    wordmark: { face: "condensed", upper: true, weight: 800, tracking: "wide", tile: "accent" },
  },
  {
    id: "encore",
    name: "Encore",
    group: "Entertainment",
    tagline: "Reviews and interviews for people who love a second listen.",
    wordmark: { face: "serif", italic: true, weight: 700, tile: "ink" },
  },
  {
    id: "final-whistle",
    name: "Final Whistle",
    group: "Sports",
    tagline: "Scores, standings and the stories behind them.",
    wordmark: { face: "slab", upper: true, weight: 800, tile: "accent" },
  },
  {
    id: "sideline",
    name: "The Sideline",
    group: "Sports",
    tagline: "Local teams, covered like they matter. Because they do.",
    wordmark: { face: "sans", italic: true, weight: 700, tile: "chrome" },
  },
  {
    id: "wellspring",
    name: "Wellspring Health",
    group: "Health & Lifestyle",
    tagline: "Health news you can use, checked by clinicians.",
    wordmark: { face: "sans", weight: 400, tile: "paper" },
  },
  {
    id: "hearth",
    name: "Hearth & Home",
    group: "Health & Lifestyle",
    tagline: "Homes, gardens and the way we live in them.",
    wordmark: { face: "serif", weight: 400, tracking: "wide", tile: "chrome" },
  },
  {
    id: "weekend-table",
    name: "Weekend Table",
    group: "Health & Lifestyle",
    tagline: "Recipes and stories for slow mornings.",
    wordmark: { face: "slab", italic: true, weight: 400, tile: "paper" },
  },
];

export function findSource(id: string): Source | undefined {
  return sources.find((source) => source.id === id);
}

export interface Topic {
  readonly id: string;
  readonly name: string;
  /** Words that find the topic's articles in titles, decks and bodies. */
  readonly keywords: readonly string[];
  readonly group: "Popular" | "Places and society" | "Money and work" | "Science and nature" | "Culture and leisure";
}

export const topicGroups: readonly Topic["group"][] = [
  "Popular",
  "Places and society",
  "Money and work",
  "Science and nature",
  "Culture and leisure",
];

export const topics: readonly Topic[] = [
  { id: "storms", name: "Storms", keywords: ["storm", "lightning", "flood", "rain"], group: "Popular" },
  { id: "transit", name: "Transit", keywords: ["transit", "train", "rail", "bridge", "ferry"], group: "Popular" },
  { id: "space", name: "Space", keywords: ["comet", "satellite", "orbit", "plasma"], group: "Popular" },
  { id: "markets", name: "Markets", keywords: ["market", "prices", "rates", "shares"], group: "Popular" },
  { id: "elections", name: "Elections", keywords: ["vote", "election", "polls", "council"], group: "Popular" },
  { id: "housing", name: "Housing", keywords: ["housing", "apartments", "homes", "rent"], group: "Places and society" },
  { id: "schools", name: "Schools", keywords: ["school", "teachers", "students"], group: "Places and society" },
  { id: "oceans", name: "Oceans", keywords: ["reef", "ocean", "sea", "coast"], group: "Places and society" },
  { id: "jobs", name: "Jobs", keywords: ["hiring", "wages", "jobs", "employ"], group: "Money and work" },
  { id: "energy", name: "Energy", keywords: ["power", "battery", "energy", "solar"], group: "Money and work" },
  { id: "startups", name: "Startups", keywords: ["startup", "founder", "app"], group: "Money and work" },
  { id: "travel", name: "Travel", keywords: ["airline", "travel", "towns", "trip"], group: "Money and work" },
  {
    id: "climate",
    name: "Climate",
    keywords: ["drought", "carbon", "climate", "warming"],
    group: "Science and nature",
  },
  {
    id: "wildlife",
    name: "Wildlife",
    keywords: ["squid", "pollinator", "coral", "birds"],
    group: "Science and nature",
  },
  { id: "forests", name: "Forests", keywords: ["forest", "trees", "wildfire"], group: "Science and nature" },
  { id: "music", name: "Music", keywords: ["album", "band", "song", "festival"], group: "Culture and leisure" },
  { id: "film", name: "Film and TV", keywords: ["film", "series", "theater", "season"], group: "Culture and leisure" },
  { id: "running", name: "Running", keywords: ["marathon", "runner", "ultra"], group: "Culture and leisure" },
  { id: "food", name: "Food", keywords: ["coffee", "dinner", "recipes", "harvest"], group: "Culture and leisure" },
  {
    id: "gardening",
    name: "Gardening",
    keywords: ["garden", "bulbs", "flowers", "wildflower"],
    group: "Culture and leisure",
  },
];

export function findTopic(id: string): Topic | undefined {
  return topics.find((topic) => topic.id === id);
}
