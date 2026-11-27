import type { Language, Photo } from "./data.js";
import type { GalleryView } from "./pages/gallery.js";

export const store = "metro-photo-library-v1";
const defaultView: GalleryView = { search: "", sort: "newest" };

export function stored(key: string): unknown {
  try {
    const value = localStorage.getItem(`${store}:${key}`);
    return value === null ? undefined : JSON.parse(value);
  } catch {
    return undefined;
  }
}

export function saved(key: string, value: unknown): void {
  localStorage.setItem(`${store}:${key}`, JSON.stringify(value));
}

export function readView(key: string): GalleryView {
  try {
    const raw = sessionStorage.getItem(`${store}:view:${key}`);
    if (!raw) return defaultView;
    const value: unknown = JSON.parse(raw);
    if (
      value &&
      typeof value === "object" &&
      "search" in value &&
      typeof value.search === "string" &&
      "sort" in value &&
      (value.sort === "newest" || value.sort === "name")
    ) {
      return { search: value.search, sort: value.sort };
    }
  } catch {
    // The default view is available when storage is blocked.
  }
  return defaultView;
}

export function readLanguage(): Language {
  const value = stored("language");
  return value === "zh-Hant" || value === "ar" ? value : "en";
}

export function readLists(): { imports: Photo[]; removed: string[] } {
  const value = stored("library");
  if (!value || typeof value !== "object" || !("imports" in value) || !("removed" in value))
    return { imports: [], removed: [] };
  const imports: readonly unknown[] = Array.isArray(value.imports) ? value.imports : [];
  const removed: readonly unknown[] = Array.isArray(value.removed) ? value.removed : [];
  return {
    removed: removed.filter((item): item is string => typeof item === "string"),
    imports: imports.flatMap((item) => {
      if (
        !item ||
        typeof item !== "object" ||
        !("id" in item) ||
        !("source" in item) ||
        !("title" in item) ||
        !("date" in item) ||
        typeof item.id !== "string" ||
        typeof item.title !== "string" ||
        typeof item.source !== "string" ||
        typeof item.date !== "string" ||
        !item.source.startsWith("data:image/") ||
        !Number.isFinite(Date.parse(item.date))
      )
        return [];
      const name = { en: item.title, "zh-Hant": item.title, ar: item.title };
      return [{ id: item.id, date: item.date, source: item.source, name, alt: name, place: "imports" }];
    }),
  };
}

export function persistLists(imports: readonly Photo[], removed: readonly string[]): void {
  saved("library", {
    removed,
    imports: imports.map(({ id, date, source, name }) => ({ id, date, source, title: name.en })),
  });
}

export function readImage(file: File, signal: AbortSignal): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > 2_000_000) return Promise.reject(new Error("Unsupported image"));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const abort = (): void => reader.abort();
    reader.addEventListener("loadend", () => signal.removeEventListener("abort", abort), { once: true });
    reader.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    reader.addEventListener("error", () => reject(reader.error), { once: true });
    reader.addEventListener(
      "load",
      () => (typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Missing image"))),
      { once: true },
    );
    signal.addEventListener("abort", abort, { once: true });
    reader.readAsDataURL(file);
  });
}
