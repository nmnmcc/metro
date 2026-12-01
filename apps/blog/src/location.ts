import { useSyncExternalStore } from "react";

export const allItems = "all";
export const recentlyDeleted = "deleted";

export interface ReadingLocation {
  /** `all`, `deleted` or a category id. */
  readonly view: string;
  /** The item open for reading. */
  readonly item: string | null;
}

const changeEvent = "readinglocationchange";

function subscribe(onChange: () => void): () => void {
  const controller = new AbortController();
  window.addEventListener("popstate", onChange, { signal: controller.signal });
  window.addEventListener(changeEvent, onChange, { signal: controller.signal });
  return () => controller.abort();
}

function parse(search: string): ReadingLocation {
  const params = new URLSearchParams(search);
  return { view: params.get("view") ?? allItems, item: params.get("item") };
}

let cachedSearch = "";
let cached: ReadingLocation = parse("");

function snapshot(): ReadingLocation {
  const { search } = window.location;
  if (search !== cachedSearch) {
    cachedSearch = search;
    cached = parse(search);
  }
  return cached;
}

export function useReadingLocation(): ReadingLocation {
  return useSyncExternalStore(subscribe, snapshot, () => cached);
}

function write(next: ReadingLocation, mode: "push" | "replace"): void {
  const url = new URL(window.location.href);
  if (next.view === allItems) url.searchParams.delete("view");
  else url.searchParams.set("view", next.view);
  if (next.item === null) url.searchParams.delete("item");
  else url.searchParams.set("item", next.item);
  if (url.href === window.location.href) return;
  const state = { opened: next.item !== null && (mode === "push" || isOpenedEntry()) };
  if (mode === "push") window.history.pushState(state, "", url);
  else window.history.replaceState(state, "", url);
  window.dispatchEvent(new Event(changeEvent));
}

function isOpenedEntry(): boolean {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null && "opened" in state && state.opened === true;
}

/** Switches the category or list without adding a history entry. */
export function showView(view: string): void {
  write({ view, item: null }, "replace");
}

/** Opens an item for reading; Back closes it again. */
export function openItem(item: string): void {
  const location = snapshot();
  if (location.item === item) return;
  write({ ...location, item }, location.item === null ? "push" : "replace");
}

/** Closes the reading view, going back when the app opened it. */
export function closeItem(): void {
  const location = snapshot();
  if (location.item === null) return;
  if (isOpenedEntry()) window.history.back();
  else write({ ...location, item: null }, "replace");
}
