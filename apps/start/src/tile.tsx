import { LiveTile } from "@nmnmcc/metro";
import type { StartTile } from "@nmnmcc/metro";
import type { MouseEvent, ReactElement } from "react";

import { appUrl, entryOf } from "./catalog.js";
import { tileLogos } from "./glyphs.js";
import { badges, liveQueue } from "./live.js";

export interface TileEvents {
  readonly live: boolean;
  readonly clearedAt: number;
  readonly paused: boolean;
  readonly onLaunch: (id: string, from: HTMLElement) => void;
}

const logos = new Map<string, ReturnType<typeof tileLogos>>();
const logosFor = (id: string): ReturnType<typeof tileLogos> => {
  const cached = logos.get(id);
  if (cached) return cached;
  const made = tileLogos(entryOf(id).glyph);
  logos.set(id, made);
  return made;
};

const modified = (event: MouseEvent): boolean => event.button !== 0 || event.shiftKey || event.altKey;

/**
 * One Start tile: a link to the app (so a middle click still opens it on its own), or a button. Start itself
 * selects tiles (right-click, Ctrl+click, Space, a slide down) and drags them.
 */
export function renderStartTile(tile: StartTile, events: TileEvents): ReactElement {
  const entry = entryOf(tile.id);
  const url = appUrl(entry);
  const logo = logosFor(entry.id);
  const queue = liveQueue(entry.id, events.live, events.clearedAt);
  const badge = events.live ? badges[entry.id] : undefined;
  return (
    <LiveTile
      name={entry.name}
      size={tile.size}
      background={entry.color}
      logo={logo}
      brandLogo={logo.small}
      {...(queue ? { queue } : {})}
      {...(badge ? { badge } : {})}
      {...(url ? { href: url } : {})}
      paused={events.paused}
      className="start-tile"
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        if (url && modified(event)) return;
        event.preventDefault();
        events.onLaunch(entry.id, event.currentTarget);
      }}
    />
  );
}
