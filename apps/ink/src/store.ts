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
  /** Whether the user has painted anything yet; untouched paintings are removed when the user leaves them. */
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
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error ?? new Error("Paint could not open its storage.")));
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
    typeof record.modified === "number" &&
    typeof record.width === "number" &&
    typeof record.height === "number" &&
    isPaperTexture(record.paper?.texture) &&
    isPaperTint(record.paper.tint)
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
  const now = Date.now();
  await Promise.all(
    copies.map(async (copy, index) => {
      if (!copy) return;
      const id = crypto.randomUUID();
      await putPainting({ ...copy.painting, id, created: now + index, modified: now + index }, copy.files);
    }),
  );
}

/** Asks the browser to keep the paintings when it runs short of space. */
export function persistStorage(): void {
  if (!("storage" in navigator) || typeof navigator.storage.persist !== "function") return;
  void navigator.storage.persisted().then((persisted) => (persisted ? true : navigator.storage.persist()));
}

/** New paintings take the shape of the space the canvas gets on this screen, 1600 px on the long side. */
export function paintingSize(): { width: number; height: number } {
  const compact = window.innerWidth < 900;
  const areaWidth = Math.max(1, window.innerWidth);
  const areaHeight = Math.max(1, window.innerHeight - (compact ? 72 : 140));
  const aspect = Math.min(2.4, Math.max(1 / 2.4, areaWidth / areaHeight));
  const long = window.matchMedia("(pointer: coarse) and (max-width: 40em)").matches ? 1280 : 1600;
  return aspect >= 1
    ? { width: long, height: Math.round(long / aspect) }
    : { width: Math.round(long * aspect), height: long };
}

export async function createPainting(origin: Origin, paper: Paper): Promise<string> {
  const id = crypto.randomUUID();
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
