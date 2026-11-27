import type { Context } from "react";
import { createContext, useContext } from "react";
import type { Direction } from "../types.js";

export interface MetroEnvironment {
  readonly dir: Direction;
  readonly portal: HTMLDivElement | null;
}

export const Environment: Context<MetroEnvironment | null> = createContext<MetroEnvironment | null>(null);

export function useMetroEnvironment(): MetroEnvironment | null {
  return useContext(Environment);
}

export function useMetroDirection(): Direction {
  return useContext(Environment)?.dir ?? "ltr";
}
