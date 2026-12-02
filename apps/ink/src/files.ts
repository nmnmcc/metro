import { photo } from "@metro-demo/photos";

import { generatePaper, paperTintInfo, PAPER_TILE } from "./engine/paper.js";
import type { Paper } from "./engine/paper.js";

export type PhotoName = Parameters<typeof photo>[0];

export const paintablePhotos: readonly { id: PhotoName; name: string }[] = [
  { id: "flowers", name: "Flowers" },
  { id: "coast", name: "Coast" },
  { id: "mountain", name: "Mountain" },
  { id: "forest", name: "Forest" },
  { id: "sunrise", name: "Sunrise" },
  { id: "city", name: "City" },
  { id: "ocean", name: "Ocean" },
  { id: "interior", name: "Interior" },
];

export function isPhotoName(value: string): value is PhotoName {
  return paintablePhotos.some((entry) => entry.id === value);
}

export function pngBlob(image: ImageData): Promise<Blob> {
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext("2d");
  if (!context) return Promise.reject(new Error("Paint couldn’t create a picture."));
  context.putImageData(image, 0, 0);
  return canvas.convertToBlob({ type: "image/png" });
}

export async function thumbnailBlob(image: ImageData, width = 480): Promise<Blob> {
  const height = Math.max(1, Math.round((image.height / image.width) * width));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Paint couldn’t create a thumbnail.");
  const bitmap = await createImageBitmap(image, { resizeWidth: width, resizeHeight: height, resizeQuality: "high" });
  try {
    context.drawImage(bitmap, 0, 0);
  } finally {
    bitmap.close();
  }
  return canvas.convertToBlob({ type: "image/webp", quality: 0.86 });
}

/** A photo scaled to cover the painting and cropped at the center. */
export async function photoCanvas(name: PhotoName, width: number, height: number): Promise<OffscreenCanvas> {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Paint couldn’t create a picture.");
  const response = await fetch(photo(name));
  if (!response.ok) throw new Error("Paint couldn’t load the photo.");
  const bitmap = await createImageBitmap(await response.blob());
  try {
    const scale = Math.max(width / bitmap.width, height / bitmap.height);
    const w = bitmap.width * scale;
    const h = bitmap.height * scale;
    context.drawImage(bitmap, (width - w) / 2, (height - h) / 2, w, h);
  } finally {
    bitmap.close();
  }
  return canvas;
}

export function pictureName(date = new Date()): string {
  const stamp = new Intl.DateTimeFormat("en-CA", { dateStyle: "short" }).format(date);
  return `Painting ${stamp}.png`;
}

interface SaveFileHandle {
  createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }>;
}

declare global {
  interface Window {
    showSaveFilePicker?: (options: {
      suggestedName: string;
      types: { description: string; accept: Record<string, string[]> }[];
    }) => Promise<SaveFileHandle>;
  }
}

/** Saves through the system file picker when the browser has one, otherwise downloads the file. */
export async function savePicture(blob: Blob, name: string): Promise<boolean> {
  if (window.showSaveFilePicker) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: name,
        types: [{ description: "PNG picture", accept: { "image/png": [".png"] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return false;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

export async function copyPicture(blob: Blob | Promise<Blob>): Promise<boolean> {
  if (typeof ClipboardItem === "undefined" || !("clipboard" in navigator)) return false;
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch {
    return false;
  }
}

const previews = new Map<string, string>();

/** A small lit swatch of the paper for pickers and the home page. */
export function paperPreview(paper: Paper, size = 96): string {
  const key = `${paper.texture}-${paper.tint}-${size}`;
  const cached = previews.get(key);
  if (cached) return cached;
  const pixels = generatePaper(paper.texture);
  const [r, g, b] = paperTintInfo(paper.tint).color;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return "";
  const image = context.createImageData(size, size);
  const height = (x: number, y: number): number =>
    (pixels[(((y + PAPER_TILE) % PAPER_TILE) * PAPER_TILE + ((x + PAPER_TILE) % PAPER_TILE)) * 4] ?? 0) / 255;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = height(x - 1, y) - height(x + 1, y);
      const dy = height(x, y - 1) - height(x, y + 1);
      const light = Math.min(1.3, Math.max(0.6, 1 + (dx * 0.55 + dy * 0.65) * 3.2));
      const shade = 1 + (light - 1) * 0.6;
      const index = (y * size + x) * 4;
      image.data[index] = r * shade * 255;
      image.data[index + 1] = g * shade * 255;
      image.data[index + 2] = b * shade * 255;
      image.data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const url = canvas.toDataURL("image/png");
  previews.set(key, url);
  return url;
}
