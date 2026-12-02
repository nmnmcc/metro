import type { Rgb } from "./color.js";

export type PaperTexture = "watercolor" | "canvas" | "sketch" | "smooth";
export type PaperTint = "white" | "cream" | "grey" | "kraft" | "black";

export interface Paper {
  readonly texture: PaperTexture;
  readonly tint: PaperTint;
}

export interface PaperTextureInfo {
  readonly id: PaperTexture;
  readonly name: string;
  /** How strongly the tooth catches the light. */
  readonly relief: number;
}

export interface PaperTintInfo {
  readonly id: PaperTint;
  readonly name: string;
  readonly color: Rgb;
}

export const paperTextures: readonly PaperTextureInfo[] = [
  { id: "watercolor", name: "Watercolor paper", relief: 2.2 },
  { id: "canvas", name: "Canvas", relief: 2.6 },
  { id: "sketch", name: "Sketch paper", relief: 1.5 },
  { id: "smooth", name: "Smooth card", relief: 0.7 },
];

export const paperTints: readonly PaperTintInfo[] = [
  { id: "white", name: "White", color: [0.97, 0.965, 0.95] },
  { id: "cream", name: "Cream", color: [0.95, 0.91, 0.82] },
  { id: "grey", name: "Grey", color: [0.78, 0.78, 0.76] },
  { id: "kraft", name: "Kraft", color: [0.72, 0.58, 0.42] },
  { id: "black", name: "Black", color: [0.13, 0.13, 0.135] },
];

export const defaultPaper: Paper = { texture: "watercolor", tint: "white" };

export function paperTextureInfo(id: PaperTexture): PaperTextureInfo {
  return paperTextures.find((info) => info.id === id) ?? { id: "watercolor", name: "Watercolor paper", relief: 2.2 };
}

export function paperTintInfo(id: PaperTint): PaperTintInfo {
  return paperTints.find((info) => info.id === id) ?? { id: "white", name: "White", color: [0.97, 0.965, 0.95] };
}

export function isPaperTexture(value: unknown): value is PaperTexture {
  return paperTextures.some((info) => info.id === value);
}

export function isPaperTint(value: unknown): value is PaperTint {
  return paperTints.some((info) => info.id === value);
}

export const PAPER_TILE = 512;
const paperCache = new Map<PaperTexture, Uint8Array<ArrayBuffer>>();

function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

interface Lattice {
  readonly values: Float32Array;
  readonly size: number;
}

function lattice(size: number, next: () => number): Lattice {
  const values = new Float32Array(size * size);
  for (let index = 0; index < values.length; index += 1) values[index] = next();
  return { values, size };
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Value noise that wraps at the tile edge; `u` and `v` run from 0 to 1 across the tile. */
function sample(grid: Lattice, u: number, v: number, stretch = 1): number {
  const columns = grid.size;
  const rows = Math.max(1, Math.round(grid.size / stretch));
  const x = u * columns;
  const y = v * rows;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smooth(x - x0);
  const fy = smooth(y - y0);
  const at = (ix: number, iy: number): number =>
    grid.values[(((iy % rows) + rows) % rows) * columns + (((ix % columns) + columns) % columns)] ?? 0;
  const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
  const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
  return top + (bottom - top) * fy;
}

function fbm(grids: readonly Lattice[], u: number, v: number): number {
  let total = 0;
  let weight = 0;
  let amplitude = 1;
  for (const grid of grids) {
    total += sample(grid, u, v) * amplitude;
    weight += amplitude;
    amplitude *= 0.55;
  }
  return total / weight;
}

/** Tileable cellular noise: the distance to the nearest jittered point, small inside each bump's center. */
function cells(count: number, next: () => number): (u: number, v: number) => number {
  const points = new Float32Array(count * count * 2);
  for (let index = 0; index < points.length; index += 1) points[index] = next();
  return (u, v) => {
    const x = u * count;
    const y = v * count;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    let nearest = 9;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const ix = (((cx + dx) % count) + count) % count;
        const iy = (((cy + dy) % count) + count) % count;
        const base = (iy * count + ix) * 2;
        const px = cx + dx + (points[base] ?? 0);
        const py = cy + dy + (points[base + 1] ?? 0);
        nearest = Math.min(nearest, (px - x) ** 2 + (py - y) ** 2);
      }
    }
    return Math.sqrt(nearest);
  };
}

function across(f: number): number {
  return Math.sin(Math.PI * Math.min(1, Math.max(0, (f - 0.08) / 0.84)));
}

function weave(x: number, y: number, jitter: number): number {
  const period = 8;
  const tx = Math.floor(x / period);
  const ty = Math.floor(y / period);
  const fx = (x % period) / period;
  const fy = (y % period) / period;
  const warpOnTop = (tx + ty) % 2 === 0;
  const warp = across(fx) * (warpOnTop ? 0.55 + 0.45 * Math.sin(Math.PI * fy) : 0.35);
  const weft = across(fy) * (warpOnTop ? 0.35 : 0.55 + 0.45 * Math.sin(Math.PI * fx));
  return Math.max(warp, weft) * (0.85 + jitter * 0.3);
}

/**
 * Builds a 512 × 512 tile that repeats without a seam. Red holds the height of the tooth, green how readily the
 * paper takes up water, blue the fibers.
 */
export function generatePaper(texture: PaperTexture): Uint8Array<ArrayBuffer> {
  const cached = paperCache.get(texture);
  if (cached) return cached;
  const next = random(texture.length * 7919 + 17);
  const size = PAPER_TILE;
  const fine = [lattice(64, next), lattice(128, next), lattice(256, next)];
  const broad = [lattice(8, next), lattice(16, next), lattice(32, next)];
  const fibers = lattice(32, next);
  const fibersCross = lattice(32, next);
  const bumps = cells(64, next);
  const smallBumps = cells(128, next);
  const height = new Float32Array(size * size);
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const v = y / size;
      const grain = fbm(fine, u, v);
      const fiber = Math.max(sample(fibers, u, v, 8), sample(fibersCross, v, u, 8));
      let h: number;
      switch (texture) {
        case "watercolor": {
          h = (1 - bumps(u, v)) * 0.55 + (1 - smallBumps(u, v)) * 0.25 + grain * 0.3 + fbm(broad, u, v) * 0.15;
          break;
        }
        case "canvas": {
          h = weave(x, y, sample(fine[0] ?? fibers, u, v)) * 0.85 + grain * 0.25;
          break;
        }
        case "sketch": {
          h = grain * 0.7 + (1 - smallBumps(u, v)) * 0.25 + fiber * 0.15;
          break;
        }
        case "smooth": {
          h = grain * 0.35 + fbm(broad, u, v) * 0.2;
          break;
        }
      }
      const index = y * size + x;
      height[index] = h;
      pixels[index * 4 + 1] = Math.round((0.35 + fbm(broad, u + 0.37, v + 0.71) * 0.65) * 255);
      pixels[index * 4 + 2] = Math.round(fiber * 255);
      pixels[index * 4 + 3] = 255;
    }
  }
  let low = Infinity;
  let high = -Infinity;
  for (const value of height) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  const range = Math.max(high - low, 1e-6);
  for (let index = 0; index < height.length; index += 1) {
    pixels[index * 4] = Math.round((((height[index] ?? 0) - low) / range) * 255);
  }
  paperCache.set(texture, pixels);
  return pixels;
}
