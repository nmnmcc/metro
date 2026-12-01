import { useSyncExternalStore } from "react";

import { defaultPaper, isPaperTexture, isPaperTint } from "./engine/paper.js";
import type { Paper } from "./engine/paper.js";
import { field } from "./field.js";

export type DryingSpeed = "slow" | "normal" | "fast" | "off";
export type ThemeChoice = "system" | "light" | "dark";

export const themeChoices: readonly { id: ThemeChoice; name: string }[] = [
  { id: "system", name: "Use system setting" },
  { id: "light", name: "Light" },
  { id: "dark", name: "Dark" },
];

export interface Preferences {
  readonly paper: Paper;
  readonly drying: DryingSpeed;
  readonly pressure: boolean;
  readonly theme: ThemeChoice;
}

export const dryingSpeeds: readonly { id: DryingSpeed; name: string; seconds: number }[] = [
  { id: "slow", name: "Slow", seconds: 40 },
  { id: "normal", name: "Normal", seconds: 15 },
  { id: "fast", name: "Fast", seconds: 6 },
  { id: "off", name: "Stay wet until I dry them", seconds: Infinity },
];

export function dryingSeconds(speed: DryingSpeed): number {
  return dryingSpeeds.find((option) => option.id === speed)?.seconds ?? 15;
}

const KEY = "paint.preferences";
const defaults: Preferences = { paper: defaultPaper, drying: "normal", pressure: true, theme: "system" };
const listeners = new Set<() => void>();
let current: Preferences = read();

function read(): Preferences {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults;
    const value: unknown = JSON.parse(raw);
    const paper = field(value, "paper");
    const texture = field(paper, "texture");
    const tint = field(paper, "tint");
    const drying = dryingSpeeds.find((option) => option.id === field(value, "drying"))?.id;
    const pressure = field(value, "pressure");
    const theme = themeChoices.find((option) => option.id === field(value, "theme"))?.id;
    return {
      paper: isPaperTexture(texture) && isPaperTint(tint) ? { texture, tint } : defaults.paper,
      drying: drying ?? defaults.drying,
      pressure: typeof pressure === "boolean" ? pressure : defaults.pressure,
      theme: theme ?? defaults.theme,
    };
  } catch {
    return defaults;
  }
}

export function updatePreferences(change: Partial<Preferences>): void {
  current = { ...current, ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Private windows can refuse storage; the choice still applies for this visit.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => defaults,
  );
}
