import type { TileSize } from "@nmnmcc/metro";

import type { GlyphName } from "./glyphs.js";

export type Category =
  | "Productivity"
  | "Social"
  | "News & Weather"
  | "Entertainment"
  | "Travel"
  | "Reference"
  | "System";

/** Something Start can show as a tile and list in the Apps view. */
export interface Entry {
  readonly id: string;
  readonly name: string;
  /** Tile and splash colour: the app's own accent. */
  readonly color: string;
  readonly glyph: GlyphName;
  readonly category: Category;
  readonly sizes: readonly TileSize[];
  /** Demo folder and dev port, for entries that open a demo app. */
  readonly app?: { readonly folder: string; readonly port: number };
}

const all: readonly TileSize[] = ["small", "medium", "wide", "large"];
const square: readonly TileSize[] = ["small", "medium"];

export const entries: readonly Entry[] = [
  {
    id: "mail",
    name: "Mail",
    color: "#0072c6",
    glyph: "mail",
    category: "Productivity",
    sizes: all,
    app: { folder: "forum", port: 5176 },
  },
  {
    id: "calendar",
    name: "Calendar",
    color: "#6b2fa0",
    glyph: "calendar",
    category: "Productivity",
    sizes: all,
    app: { folder: "todo", port: 5173 },
  },
  {
    id: "people",
    name: "People",
    color: "#d24726",
    glyph: "people",
    category: "Social",
    sizes: all,
    app: { folder: "people", port: 5180 },
  },
  {
    id: "weather",
    name: "Weather",
    color: "#1c7fd6",
    glyph: "weather",
    category: "News & Weather",
    sizes: all,
    app: { folder: "weather", port: 5179 },
  },
  {
    id: "news",
    name: "News",
    color: "#a20025",
    glyph: "news",
    category: "News & Weather",
    sizes: all,
    app: { folder: "news", port: 5177 },
  },
  {
    id: "travel",
    name: "Travel",
    color: "#8a2a8b",
    glyph: "travel",
    category: "Travel",
    sizes: all,
    app: { folder: "travel", port: 5178 },
  },
  {
    id: "music",
    name: "Music",
    color: "#e8501b",
    glyph: "music",
    category: "Entertainment",
    sizes: all,
    app: { folder: "music", port: 5182 },
  },
  {
    id: "reader",
    name: "Reader",
    color: "#b4262b",
    glyph: "reader",
    category: "Reference",
    sizes: ["small", "medium", "wide"],
    app: { folder: "magazine", port: 5183 },
  },
  {
    id: "reading-list",
    name: "Reading List",
    color: "#7a3b98",
    glyph: "bookmark",
    category: "Reference",
    sizes: ["small", "medium", "wide"],
    app: { folder: "blog", port: 5175 },
  },
  {
    id: "notes",
    name: "Notes",
    color: "#80397b",
    glyph: "notes",
    category: "Productivity",
    sizes: all,
    app: { folder: "notes", port: 5174 },
  },
  {
    id: "paint",
    name: "Paint",
    color: "#d9531e",
    glyph: "paint",
    category: "Entertainment",
    sizes: all,
    app: { folder: "ink", port: 5181 },
  },
  { id: "desktop", name: "Desktop", color: "#2b6c8f", glyph: "desktop", category: "System", sizes: ["medium", "wide"] },
  { id: "photos", name: "Photos", color: "#008299", glyph: "photos", category: "Entertainment", sizes: all },
  {
    id: "store",
    name: "Store",
    color: "#00a300",
    glyph: "store",
    category: "System",
    sizes: ["small", "medium", "wide"],
  },
  { id: "settings", name: "PC settings", color: "#4f4f4f", glyph: "settings", category: "System", sizes: square },
  { id: "web", name: "Web", color: "#1e6fc0", glyph: "web", category: "Reference", sizes: square },
];

export const entryById: ReadonlyMap<string, Entry> = new Map(entries.map((entry) => [entry.id, entry]));

export function entryOf(id: string): Entry {
  const entry = entryById.get(id);
  if (!entry) throw new Error(`Start has no entry "${id}".`);
  return entry;
}

/** Storybook serves every demo at demos/<folder>/ beside demos/start/; dev servers run on their own ports. */
export function appUrl(entry: Entry): string | undefined {
  if (!entry.app) return undefined;
  return import.meta.env.DEV
    ? `http://${location.hostname}:${entry.app.port}/`
    : new URL(`../${entry.app.folder}/`, location.href).href;
}

export interface TilePlan {
  readonly id: string;
  readonly size: TileSize;
}

export interface GroupPlan {
  readonly id: string;
  readonly name: string;
  readonly tiles: readonly TilePlan[];
}

export const defaultGroups: readonly GroupPlan[] = [
  {
    id: "everyday",
    name: "Everyday",
    tiles: [
      { id: "mail", size: "wide" },
      { id: "calendar", size: "wide" },
      { id: "people", size: "medium" },
      { id: "reading-list", size: "medium" },
      { id: "desktop", size: "wide" },
      { id: "photos", size: "wide" },
      { id: "store", size: "medium" },
      { id: "settings", size: "small" },
      { id: "web", size: "small" },
    ],
  },
  {
    id: "today",
    name: "Today",
    tiles: [
      { id: "weather", size: "large" },
      { id: "news", size: "wide" },
      { id: "travel", size: "wide" },
      { id: "music", size: "wide" },
    ],
  },
  {
    id: "create",
    name: "Create",
    tiles: [
      { id: "notes", size: "medium" },
      { id: "paint", size: "medium" },
      { id: "reader", size: "wide" },
    ],
  },
];
