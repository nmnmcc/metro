import { isPaperTexture, isPaperTint } from "./engine/paper.js";
import type { Paper } from "./engine/paper.js";
import { field } from "./field.js";

export type Origin =
  | { readonly kind: "blank" }
  | { readonly kind: "activity"; readonly id: string }
  | { readonly kind: "photo"; readonly id: string };

export interface Painting {
  readonly id: string;
  readonly created: number;
  readonly modified: number;
  readonly width: number;
  readonly height: number;
  readonly paper: Paper;
  readonly origin: Origin;
  readonly thumbnail: Blob | null;
  /** Whether the painting has work to show in the home gallery. */
  readonly touched: boolean;
}

/** The layers, wet paint included, and the finished picture at full size. */
export interface PaintingFiles {
  readonly data: Blob;
  readonly picture: Blob | null;
}

interface LayerRecord extends PaintingFiles {
  readonly id: string;
}

const DB_NAME = "paint";
const PAINTINGS = "paintings";
const LAYERS = "layers";

function paintingId(): string {
  return crypto.getRandomValues(new Uint32Array(4)).join("-");
}
export const COMPACT_WIDTH = 1240;

let opening: Promise<IDBDatabase> | null = null;
const changes = new EventTarget();

/** Runs after paintings are added, saved or removed. */
export function onPaintingsChanged(listener: () => void): () => void {
  changes.addEventListener("change", listener);
  return () => changes.removeEventListener("change", listener);
}

function changed(): void {
  changes.dispatchEvent(new Event("change"));
}

function database(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.addEventListener("upgradeneeded", () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PAINTINGS)) db.createObjectStore(PAINTINGS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(LAYERS)) db.createObjectStore(LAYERS, { keyPath: "id" });
    });
    request.addEventListener("success", () => {
      const db = request.result;
      const reset = (): void => {
        db.close();
        opening = null;
      };
      db.addEventListener("versionchange", reset);
      db.addEventListener("close", reset);
      resolve(db);
    });
    request.addEventListener("error", () => reject(request.error ?? new Error("Paint could not open its storage.")));
  }).catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

function done(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.addEventListener("complete", () => resolve());
    transaction.addEventListener("error", () => reject(transaction.error ?? new Error("Paint could not save.")));
    transaction.addEventListener("abort", () => reject(transaction.error ?? new Error("Paint could not save.")));
  });
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error ?? new Error("Paint could not read.")));
  });
}

function isPainting(value: unknown): value is Painting {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Partial<Painting>;
  return (
    typeof record.id === "string" &&
    typeof record.created === "number" &&
    Number.isFinite(record.created) &&
    typeof record.modified === "number" &&
    Number.isFinite(new Date(record.modified).getTime()) &&
    typeof record.width === "number" &&
    Number.isSafeInteger(record.width) &&
    record.width > 0 &&
    typeof record.height === "number" &&
    Number.isSafeInteger(record.height) &&
    record.height > 0 &&
    isPaperTexture(record.paper?.texture) &&
    isPaperTint(record.paper.tint) &&
    (record.origin?.kind === "blank" ||
      ((record.origin?.kind === "activity" || record.origin?.kind === "photo") &&
        typeof record.origin.id === "string")) &&
    (record.thumbnail === null || record.thumbnail instanceof Blob) &&
    typeof record.touched === "boolean"
  );
}

export async function listPaintings(): Promise<Painting[]> {
  const db = await database();
  const all = await result(db.transaction(PAINTINGS).objectStore(PAINTINGS).getAll());
  return all.filter(isPainting).toSorted((a, b) => b.modified - a.modified);
}

export async function getPainting(id: string): Promise<{ painting: Painting; files: PaintingFiles | null } | null> {
  const db = await database();
  const transaction = db.transaction([PAINTINGS, LAYERS]);
  const [painting, layers] = await Promise.all([
    result<unknown>(transaction.objectStore(PAINTINGS).get(id)),
    result<unknown>(transaction.objectStore(LAYERS).get(id)),
  ]);
  if (!isPainting(painting)) return null;
  const data = field(layers, "data");
  const picture = field(layers, "picture");
  const files = data instanceof Blob ? { data, picture: picture instanceof Blob ? picture : null } : null;
  return { painting, files };
}

export async function putPainting(painting: Painting, files?: PaintingFiles | null): Promise<void> {
  const db = await database();
  const transaction = db.transaction([PAINTINGS, LAYERS], "readwrite");
  transaction.objectStore(PAINTINGS).put(painting);
  if (files) transaction.objectStore(LAYERS).put({ id: painting.id, ...files } satisfies LayerRecord);
  if (files === null) transaction.objectStore(LAYERS).delete(painting.id);
  await done(transaction);
  if (painting.touched) changed();
}

export async function deletePaintings(ids: readonly string[]): Promise<void> {
  const db = await database();
  const transaction = db.transaction([PAINTINGS, LAYERS], "readwrite");
  for (const id of ids) {
    transaction.objectStore(PAINTINGS).delete(id);
    transaction.objectStore(LAYERS).delete(id);
  }
  await done(transaction);
  changed();
}

export async function duplicatePaintings(ids: readonly string[]): Promise<void> {
  const copies = await Promise.all(ids.map((id) => getPainting(id)));
  const db = await database();
  const transaction = db.transaction([PAINTINGS, LAYERS], "readwrite");
  const paintings = transaction.objectStore(PAINTINGS);
  const layers = transaction.objectStore(LAYERS);
  const now = Date.now();
  for (const [index, copy] of copies.entries()) {
    if (!copy) continue;
    const id = paintingId();
    paintings.add({ ...copy.painting, id, created: now + index, modified: now + index } satisfies Painting);
    if (copy.files) layers.add({ id, ...copy.files } satisfies LayerRecord);
  }
  await done(transaction);
  changed();
}

/** Asks the browser to keep the paintings when it runs short of space. */
export function persistStorage(): void {
  if (!("storage" in navigator)) return;
  const storage = navigator.storage;
  if (typeof storage.persisted !== "function" || typeof storage.persist !== "function") return;
  void storage
    .persisted()
    .then((persisted) => (persisted ? true : storage.persist()))
    .catch(() => {});
}

/** New paintings take the shape of the space the canvas gets on this screen, 1600 px on the long side. */
export function paintingSize(): { width: number; height: number } {
  const compact = window.innerWidth < COMPACT_WIDTH;
  const areaWidth = Math.max(1, window.innerWidth);
  const areaHeight = Math.max(1, window.innerHeight - (compact ? 72 : 140));
  const aspect = Math.min(2.4, Math.max(1 / 2.4, areaWidth / areaHeight));
  const long = window.matchMedia("(pointer: coarse) and (max-width: 40em)").matches ? 1280 : 1600;
  return aspect >= 1
    ? { width: long, height: Math.round(long / aspect) }
    : { width: Math.round(long * aspect), height: long };
}

export async function createPainting(origin: Origin, paper: Paper): Promise<string> {
  const id = paintingId();
  const now = Date.now();
  await putPainting({
    id,
    created: now,
    modified: now,
    ...paintingSize(),
    paper,
    origin,
    thumbnail: null,
    touched: false,
  });
  return id;
}
