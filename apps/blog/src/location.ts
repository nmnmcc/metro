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
  const state = { opened: next.item !== null && (mode === "push" || hasReadingBack()) };
  if (mode === "push") window.history.pushState(state, "", url);
  else window.history.replaceState(state, "", url);
  window.dispatchEvent(new Event(changeEvent));
}

/** Whether this reading entry was opened from the list in this tab. */
export function hasReadingBack(): boolean {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null && "opened" in state && state.opened === true;
}

interface PendingReturn {
  view: string | null;
  item: string | null;
}

let pendingReturn: PendingReturn | null = null;

function backToList(view: string | null): void {
  if (pendingReturn) {
    pendingReturn.view = view ?? pendingReturn.view;
    pendingReturn.item = null;
    return;
  }
  const next: PendingReturn = { view, item: null };
  pendingReturn = next;
  window.addEventListener(
    "popstate",
    () => {
      pendingReturn = null;
      // Update the list entry before subscribers read the new location.
      if (next.view !== null) write({ view: next.view, item: null }, "replace");
      if (next.item !== null) openItem(next.item);
    },
    { capture: true, once: true },
  );
  window.history.back();
}

/** Switches the category or list without adding a history entry. */
export function showView(view: string): void {
  if (hasReadingBack()) backToList(view);
  else write({ view, item: null }, "replace");
}

/** Opens an item for reading; Back closes it again. */
export function openItem(item: string): void {
  if (pendingReturn) {
    pendingReturn.item = item;
    return;
  }
  const location = snapshot();
  if (location.item === item) return;
  write({ ...location, item }, location.item === null ? "push" : "replace");
}

/** Closes the reading view, going back when the app opened it. */
export function closeItem(): void {
  const location = snapshot();
  if (location.item === null) return;
  if (hasReadingBack()) backToList(null);
  else write({ ...location, item: null }, "replace");
}

/** Parses a web address that can be opened as a saved page. */
export function webAddress(address: string): URL | null {
  try {
    const url = new URL(address);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}
