import { useMediaQuery, useMetroPlatform } from "@nmnmcc/metro-core";
import type { Platform } from "@nmnmcc/metro-core";

import type { Source } from "./model.js";
import { folderName, isFolderId, isQuickView, quickViewNames } from "./model.js";
import { personName } from "./store.js";

export type Pane = "folders" | "list" | "message";
export type LayoutMode = "wide" | "medium" | "narrow";

/** Three columns from 1024 px, two from 501 px, and one column in a snapped window or on a phone. */
export function useLayout(): { layout: LayoutMode; platform: Platform } {
  const platform = useMetroPlatform();
  const wide = useMediaQuery("(min-width: 1024px)");
  const medium = useMediaQuery("(min-width: 501px)");
  const layout: LayoutMode = platform === "phone" || !medium ? "narrow" : wide ? "wide" : "medium";
  return { layout, platform };
}

export function sourceName(source: Source): string {
  if (source.startsWith("quick:")) {
    const view = source.slice("quick:".length);
    return isQuickView(view) ? quickViewNames[view] : source;
  }
  if (source.startsWith("person:")) return personName(source.slice("person:".length));
  return isFolderId(source) ? folderName(source) : source;
}
