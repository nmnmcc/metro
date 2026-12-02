import { photo } from "@metro-demo/photos";
import type { RichTextValue } from "@nmnmcc/metro-controls";

import { emptyNote, noteFromHtml, noteText } from "./note-content.js";

export type PhotoName = Parameters<typeof photo>[0];

export const photoNames: readonly PhotoName[] = [
  "coast",
  "forest",
  "mountain",
  "flowers",
  "interior",
  "architecture",
  "sunrise",
  "rain",
  "city",
  "ocean",
  "desert",
  "night",
];

export const photoLabels: Record<PhotoName, string> = {
  architecture: "Concrete steps in soft light",
  city: "City skyline on a clear day",
  coast: "Turquoise water along a rocky coast",
  concert: "Crowd at a concert",
  desert: "Sand dunes under a pale sky",
  flowers: "Close-up of spring flowers",
  forest: "Misty evergreen forest",
  interior: "Living room with modern furniture",
  mountain: "Hiker on a ridge at sunset",
  night: "City lights at night from above",
  ocean: "Deep blue ocean surface",
  rain: "Rain on a window above a lake",
  record: "Record spinning on a turntable",
  storm: "Lightning over a dark sky",
  studio: "Mixing desk in a studio",
  sunrise: "Sunrise over the sea",
};

export interface TextItem {
  readonly id: string;
  readonly kind: "text";
  readonly x: number;
  readonly y: number;
  readonly width: number;
  /** The note's document: formatted text, lists, tables, pictures and tags. */
  readonly content: RichTextValue;
}

export interface PictureItem {
  readonly id: string;
  readonly kind: "picture";
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly photo: PhotoName;
}

export type PageItem = TextItem | PictureItem;

export interface Stroke {
  readonly id: string;
  readonly color: string;
  readonly width: number;
  readonly highlighter: boolean;
  /** Flat list of x, y pairs in page coordinates. */
  readonly points: readonly number[];
}

export interface NotePage {
  readonly id: string;
  readonly title: string;
  readonly created: number;
  readonly subpage: boolean;
  readonly pinned: boolean;
  readonly items: readonly PageItem[];
  readonly ink: readonly Stroke[];
}

export interface Section {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly pages: readonly NotePage[];
}

export interface Notebook {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly sections: readonly Section[];
}

export type ThemeSetting = "system" | "light" | "dark";

/** Ink and font color that follows the theme's text color. */
export const automaticColor = "currentColor";

export interface Settings {
  readonly theme: ThemeSetting;
  readonly showNavigation: boolean;
  readonly defaultNotebook: string;
  readonly penDraws: boolean;
  readonly radialButton: boolean;
}

export interface NotesData {
  readonly notebooks: readonly Notebook[];
  readonly recent: readonly string[];
  readonly pageId: string;
  readonly settings: Settings;
}

export interface Swatch {
  readonly name: string;
  readonly value: string;
}

/** Pastel tab colors for sections, in the order new sections take them. */
export const sectionColors: readonly Swatch[] = [
  { name: "Blue", value: "#8aa8e4" },
  { name: "Orange", value: "#f6b078" },
  { name: "Green", value: "#91baae" },
  { name: "Yellow", value: "#ffd869" },
  { name: "Lavender", value: "#b49ede" },
  { name: "Rose", value: "#f69b9b" },
  { name: "Aqua", value: "#86cbd6" },
  { name: "Olive", value: "#c3cf8a" },
];

/** Notebook cover colors. */
export const notebookColors: readonly Swatch[] = [
  { name: "Plum", value: "#80397b" },
  { name: "Navy", value: "#2b579a" },
  { name: "Forest", value: "#217346" },
  { name: "Rust", value: "#b7472a" },
  { name: "Ocean", value: "#0f6fa6" },
  { name: "Grape", value: "#5c2d91" },
];

export const highlightColors: readonly Swatch[] = [
  { name: "Yellow", value: "#ffff00" },
  { name: "Green", value: "#00ff00" },
  { name: "Turquoise", value: "#00ffff" },
  { name: "Pink", value: "#ff00ff" },
  { name: "Blue", value: "#76c5ff" },
  { name: "Orange", value: "#ffb35c" },
  { name: "Gray", value: "#c8c8c8" },
  { name: "No highlight", value: "transparent" },
];

export const fontColors: readonly Swatch[] = [
  { name: "Automatic", value: automaticColor },
  { name: "Red", value: "#d13438" },
  { name: "Orange", value: "#ca5010" },
  { name: "Green", value: "#10893e" },
  { name: "Blue", value: "#2b7cd3" },
  { name: "Purple", value: "#8e49c8" },
  { name: "Gray", value: "#7a7574" },
  { name: "Teal", value: "#038387" },
];

export const penColors: readonly Swatch[] = [
  { name: "Automatic", value: automaticColor },
  { name: "Blue", value: "#1f5fbf" },
  { name: "Red", value: "#d42020" },
  { name: "Green", value: "#118040" },
  { name: "Purple", value: "#80397b" },
  { name: "Orange", value: "#e8730c" },
  { name: "Yellow", value: "#f2d600" },
  { name: "Aqua", value: "#00a5c2" },
];

export const penWidths: readonly number[] = [1, 2, 3, 5, 8, 12];

export const fontSizes: readonly number[] = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36];

export const storageKey = "metro.notes.v2";

export const defaultSettings: Settings = {
  theme: "system",
  showNavigation: true,
  defaultNotebook: "",
  penDraws: true,
  radialButton: true,
};

export function newId(prefix: string): string {
  return `${prefix}-${crypto.getRandomValues(new Uint32Array(2)).join("")}`;
}

export function pageLabel(page: NotePage): string {
  return page.title.trim() || "Untitled page";
}

export function pageText(page: NotePage): string {
  return page.items
    .map((item) => (item.kind === "text" ? noteText(item.content) : photoLabels[item.photo]))
    .join(" ")
    .replaceAll(/\s+/gu, " ")
    .trim();
}

export interface PageLocation {
  readonly notebook: Notebook;
  readonly section: Section;
  readonly page: NotePage;
}

export function locatePage(data: NotesData, pageId: string): PageLocation | null {
  for (const notebook of data.notebooks) {
    for (const section of notebook.sections) {
      const page = section.pages.find((candidate) => candidate.id === pageId);
      if (page) return { notebook, section, page };
    }
  }
  return null;
}

export function firstPage(data: NotesData): PageLocation | null {
  const preferred = data.notebooks.find((notebook) => notebook.id === data.settings.defaultNotebook);
  for (const notebook of preferred ? [preferred, ...data.notebooks] : data.notebooks) {
    for (const section of notebook.sections) {
      const page = section.pages[0];
      if (page) return { notebook, section, page };
    }
  }
  return null;
}

export function blankPage(title = ""): NotePage {
  return { id: newId("page"), title, created: Date.now(), subpage: false, pinned: false, items: [], ink: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPhoto(value: unknown): value is PhotoName {
  return typeof value === "string" && Object.hasOwn(photoLabels, value);
}

function isNoteContent(value: unknown): value is RichTextValue {
  return isRecord(value) && isRecord(value["root"]) && Array.isArray(value["root"]["children"]);
}

/** A new note at a place on the page, empty or holding the given HTML. */
export function textItem(x: number, y: number, width: number, html = ""): TextItem {
  return { id: newId("note"), kind: "text", x, y, width, content: html === "" ? emptyNote() : noteFromHtml(html) };
}

function readItem(value: unknown): PageItem | null {
  if (!isRecord(value)) return null;
  const { id, kind, x, y, width } = value;
  if (typeof id !== "string" || typeof x !== "number" || typeof y !== "number" || typeof width !== "number") {
    return null;
  }
  if (kind === "text") {
    const content = value["content"];
    if (isNoteContent(content)) return { id, kind, x, y, width, content };
    // Notes saved as HTML before notes kept their own document.
    if (typeof value["html"] === "string") return { id, kind, x, y, width, content: noteFromHtml(value["html"]) };
    return null;
  }
  if (kind === "picture" && isPhoto(value["photo"])) return { id, kind, x, y, width, photo: value["photo"] };
  return null;
}

function readStroke(value: unknown): Stroke | null {
  if (!isRecord(value)) return null;
  const { id, color, width, highlighter, points } = value;
  if (
    typeof id !== "string" ||
    typeof color !== "string" ||
    typeof width !== "number" ||
    !Array.isArray(points) ||
    !points.every((point) => typeof point === "number")
  ) {
    return null;
  }
  return { id, color, width, highlighter: highlighter === true, points };
}

function readList<T>(value: unknown, read: (entry: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null;
  const result: T[] = [];
  for (const entry of value) {
    const item = read(entry);
    if (item === null) return null;
    result.push(item);
  }
  return result;
}

function readPage(value: unknown): NotePage | null {
  if (!isRecord(value)) return null;
  const { id, title, created } = value;
  const items = readList(value["items"], readItem);
  const ink = readList(value["ink"], readStroke);
  if (
    typeof id !== "string" ||
    typeof title !== "string" ||
    typeof created !== "number" ||
    !Number.isFinite(new Date(created).getTime()) ||
    !items ||
    !ink
  ) {
    return null;
  }
  return { id, title, created, subpage: value["subpage"] === true, pinned: value["pinned"] === true, items, ink };
}

function readSection(value: unknown): Section | null {
  if (!isRecord(value)) return null;
  const { id, name, color } = value;
  const pages = readList(value["pages"], readPage);
  if (typeof id !== "string" || typeof name !== "string" || typeof color !== "string" || !pages) return null;
  return { id, name, color, pages };
}

function readNotebook(value: unknown): Notebook | null {
  if (!isRecord(value)) return null;
  const { id, name, color } = value;
  const sections = readList(value["sections"], readSection);
  if (typeof id !== "string" || typeof name !== "string" || typeof color !== "string" || !sections) return null;
  return { id, name, color, sections };
}

function readSettings(value: unknown): Settings {
  if (!isRecord(value)) return defaultSettings;
  const theme = value["theme"];
  return {
    theme: theme === "light" || theme === "dark" ? theme : "system",
    showNavigation: value["showNavigation"] !== false,
    defaultNotebook: typeof value["defaultNotebook"] === "string" ? value["defaultNotebook"] : "",
    penDraws: value["penDraws"] !== false,
    radialButton: value["radialButton"] !== false,
  };
}

export type LoadResult = { readonly status: "saved"; readonly data: NotesData } | { readonly status: "unreadable" };

export function loadData(): LoadResult | null {
  let stored: string | null;
  try {
    stored = localStorage.getItem(storageKey);
  } catch {
    return { status: "unreadable" };
  }
  if (stored === null) return null;
  try {
    const value: unknown = JSON.parse(stored);
    if (!isRecord(value)) return { status: "unreadable" };
    const notebooks = readList(value["notebooks"], readNotebook);
    const recent = readList(value["recent"], (entry) => (typeof entry === "string" ? entry : null));
    if (!notebooks || !recent || typeof value["pageId"] !== "string") return { status: "unreadable" };
    return {
      status: "saved",
      data: { notebooks, recent, pageId: value["pageId"], settings: readSettings(value["settings"]) },
    };
  } catch {
    return { status: "unreadable" };
  }
}

export function saveData(data: NotesData): boolean {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function photoUrl(name: PhotoName): string {
  return photo(name);
}

/** The saved theme, read before the first render so the page never flashes the wrong palette. */
export function savedTheme(): ThemeSetting {
  const loaded = loadData();
  return loaded?.status === "saved" ? loaded.data.settings.theme : "system";
}
