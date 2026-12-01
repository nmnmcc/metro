import { hexToRgb } from "./engine/color.js";
import type { Rgb } from "./engine/color.js";
import type { ToolId } from "./engine/engine.js";

export interface ToolInfo {
  readonly id: ToolId;
  readonly name: string;
  readonly key: string;
  readonly size: number;
  /** The tool lays down paint that stays wet for a while. */
  readonly wet: boolean;
}

export const toolInfo: readonly ToolInfo[] = [
  { id: "oil", name: "Oil brush", key: "1", size: 42, wet: true },
  { id: "watercolor", name: "Watercolor brush", key: "2", size: 46, wet: true },
  { id: "pastel", name: "Pastel", key: "3", size: 34, wet: false },
  { id: "pencil", name: "Pencil", key: "4", size: 12, wet: false },
  { id: "knife", name: "Palette knife", key: "5", size: 40, wet: false },
  { id: "eraser", name: "Eraser", key: "6", size: 44, wet: false },
];

export function tool(id: ToolId): ToolInfo {
  return toolInfo.find((info) => info.id === id) ?? { id: "oil", name: "Oil brush", key: "1", size: 42, wet: true };
}

export interface Paint {
  readonly id: string;
  readonly name: string;
  readonly color: Rgb;
}

const paint = (id: string, name: string, hex: string): Paint => ({ id, name, color: hexToRgb(hex) });

export const paints: readonly Paint[] = [
  paint("white", "Titanium white", "#f6f4ee"),
  paint("lemon", "Lemon yellow", "#f4e04a"),
  paint("yellow", "Cadmium yellow", "#f2b705"),
  paint("orange", "Orange", "#ef7b1a"),
  paint("vermilion", "Vermilion", "#dd3b22"),
  paint("crimson", "Crimson", "#a8122f"),
  paint("rose", "Rose", "#d9468f"),
  paint("violet", "Violet", "#5b2a86"),
  paint("ultramarine", "Ultramarine", "#1f3f9a"),
  paint("cerulean", "Cerulean", "#2a8fd0"),
  paint("turquoise", "Turquoise", "#19a7a0"),
  paint("viridian", "Viridian", "#0f6b4f"),
  paint("sap", "Sap green", "#5c8a24"),
  paint("ochre", "Yellow ochre", "#c99a3c"),
  paint("sienna", "Burnt sienna", "#9a4a24"),
  paint("umber", "Burnt umber", "#5a3a22"),
  paint("grey", "Payne's grey", "#4a5560"),
  paint("black", "Ivory black", "#1b1b1d"),
];
