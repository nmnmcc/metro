import { useSyncExternalStore } from "react";

import { seedRecents } from "./documents.js";

export type ViewMode = "one" | "two" | "continuous";
export type HighlightColor = "yellow" | "green" | "blue" | "pink";
export type Rotation = 0 | 90 | 180 | 270;

export const highlightColors: readonly HighlightColor[] = ["yellow", "green", "blue", "pink"];

export interface TextSpan {
  readonly page: number;
  readonly start: number;
  readonly end: number;
}

export interface Highlight extends TextSpan {
  readonly id: string;
  readonly color: HighlightColor;
}

export interface Note extends TextSpan {
  readonly id: string;
  readonly text: string;
  readonly created: number;
}

export interface DocState {
  readonly page: number;
  readonly view: ViewMode | null;
  readonly rotation: Rotation;
  readonly bookmarks: readonly number[];
  readonly highlights: readonly Highlight[];
  readonly notes: readonly Note[];
}

export interface Recent {
  readonly id: string;
  readonly opened: number;
}

export type ThemeChoice = "system" | "light" | "dark";

export interface Options {
  readonly theme: ThemeChoice;
  readonly defaultView: ViewMode;
  readonly shadows: boolean;
  readonly highlight: HighlightColor;
}

export interface ReaderData {
  readonly recents: readonly Recent[];
  readonly docs: Readonly<Record<string, DocState>>;
  readonly options: Options;
  readonly open: readonly string[];
}

const storageKey = "metro-reader";
const dateLimit = 8_640_000_000_000_000;

export const emptyDoc: DocState = { page: 0, view: null, rotation: 0, bookmarks: [], highlights: [], notes: [] };

function seed(): ReaderData {
  const now = Date.now();
  return {
    recents: seedRecents.map(([id, days]) => {
      const opened = new Date(now);
      opened.setDate(opened.getDate() - days);
      return { id, opened: opened.getTime() };
    }),
    docs: {},
    options: { theme: "system", defaultView: "continuous", shadows: true, highlight: "yellow" },
    open: [],
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isView = (value: unknown): value is ViewMode => value === "one" || value === "two" || value === "continuous";
const isColor = (value: unknown): value is HighlightColor =>
  typeof value === "string" && (highlightColors as readonly string[]).includes(value);
const count = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const list = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);
const sessionOnly = (id: string): boolean => id.startsWith("local-");

function span(value: Record<string, unknown>): TextSpan | null {
  const { page, start, end } = value;
  return count(page) && count(start) && count(end) && end > start ? { page, start, end } : null;
}

function readDoc(value: unknown): DocState | null {
  if (!isRecord(value)) return null;
  const rotation = value["rotation"];
  return {
    page: count(value["page"]) ? value["page"] : 0,
    view: isView(value["view"]) ? value["view"] : null,
    rotation: rotation === 90 || rotation === 180 || rotation === 270 ? rotation : 0,
    bookmarks: list(value["bookmarks"]).filter(count),
    highlights: list(value["highlights"]).flatMap((entry) => {
      if (!isRecord(entry) || typeof entry["id"] !== "string" || !isColor(entry["color"])) return [];
      const range = span(entry);
      return range ? [{ ...range, id: entry["id"], color: entry["color"] }] : [];
    }),
    notes: list(value["notes"]).flatMap((entry) => {
      if (!isRecord(entry) || typeof entry["id"] !== "string" || typeof entry["text"] !== "string") return [];
      const range = span(entry);
      const created = count(entry["created"]) ? entry["created"] : 0;
      return range ? [{ ...range, id: entry["id"], text: entry["text"], created: Math.min(created, dateLimit) }] : [];
    }),
  };
}

function parse(raw: string | null): ReaderData {
  const fallback = seed();
  if (raw === null) return fallback;
  const value: unknown = JSON.parse(raw);
  if (!isRecord(value)) return fallback;
  const options = isRecord(value["options"]) ? value["options"] : {};
  const docs = isRecord(value["docs"]) ? value["docs"] : {};
  return {
    recents: list(value["recents"]).flatMap((entry) =>
      isRecord(entry) && typeof entry["id"] === "string" && count(entry["opened"]) && entry["opened"] <= dateLimit
        ? [{ id: entry["id"], opened: entry["opened"] }]
        : [],
    ),
    docs: Object.fromEntries(
      Object.entries(docs).flatMap(([id, entry]) => {
        const doc = readDoc(entry);
        return doc ? [[id, doc]] : [];
      }),
    ),
    options: {
      theme: options["theme"] === "light" || options["theme"] === "dark" ? options["theme"] : "system",
      defaultView: isView(options["defaultView"]) ? options["defaultView"] : fallback.options.defaultView,
      shadows: typeof options["shadows"] === "boolean" ? options["shadows"] : fallback.options.shadows,
      highlight: isColor(options["highlight"]) ? options["highlight"] : fallback.options.highlight,
    },
    open: list(value["open"]).filter((id): id is string => typeof id === "string"),
  };
}

function splitData(data: ReaderData, filter: (id: string) => boolean): ReaderData {
  return {
    ...data,
    recents: data.recents.filter((entry) => filter(entry.id)),
    docs: Object.fromEntries(Object.entries(data.docs).filter(([id]) => filter(id))),
    open: data.open.filter(filter),
  };
}

function persistentData(data: ReaderData): ReaderData {
  return splitData(data, (id) => !sessionOnly(id));
}

function load(): { data: ReaderData; permanent: boolean } {
  let raw: string | null;
  try {
    raw = localStorage.getItem(storageKey);
  } catch {
    return { data: seed(), permanent: false };
  }
  try {
    return { data: persistentData(parse(raw)), permanent: true };
  } catch {
    return { data: seed(), permanent: true };
  }
}

let state = load();
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function sync(event: StorageEvent): void {
  if (event.storageArea !== localStorage) return;
  if (event.key !== storageKey && event.key !== null) return;
  const saved = load();
  const session = splitData(state.data, sessionOnly);
  state = {
    permanent: saved.permanent,
    data: {
      ...saved.data,
      recents: [...session.recents, ...saved.data.recents].toSorted((a, b) => b.opened - a.opened),
      open: [...saved.data.open, ...session.open],
      docs: { ...saved.data.docs, ...session.docs },
    },
  };
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", sync);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", sync);
  };
}

/** Changes Reader's saved state and writes it to local storage when the browser allows it. */
export function update(change: (data: ReaderData) => ReaderData): void {
  const data = change(state.data);
  if (data === state.data) return;
  let permanent = state.permanent;
  try {
    localStorage.setItem(storageKey, JSON.stringify(persistentData(data)));
    permanent = true;
  } catch {
    permanent = false;
  }
  state = { data, permanent };
  emit();
}

export function readData(): ReaderData {
  return state.data;
}

/** Reader's saved state: recent files, open files, per-document annotations and options. */
export function useReaderData(): { readonly data: ReaderData; readonly permanent: boolean } {
  return useSyncExternalStore(subscribe, () => state);
}

export function docState(data: ReaderData, id: string): DocState {
  return data.docs[id] ?? emptyDoc;
}

export function updateDoc(id: string, change: (doc: DocState) => DocState): void {
  update((data) => {
    const current = docState(data, id);
    const next = change(current);
    return next === current ? data : { ...data, docs: { ...data.docs, [id]: next } };
  });
}

export function touchRecent(id: string): void {
  update((data) => ({
    ...data,
    recents: [{ id, opened: Date.now() }, ...data.recents.filter((entry) => entry.id !== id)],
    open: data.open.includes(id) ? data.open : [...data.open, id],
  }));
}

export function closeDocument(id: string): void {
  update((data) => ({ ...data, open: data.open.filter((entry) => entry !== id) }));
}

export function removeRecents(ids: readonly string[]): void {
  update((data) => ({ ...data, recents: data.recents.filter((entry) => !ids.includes(entry.id)) }));
}

export function setOptions(change: Partial<Options>): void {
  update((data) => ({ ...data, options: { ...data.options, ...change } }));
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
