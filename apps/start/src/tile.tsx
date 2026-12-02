import { LiveTile } from "@nmnmcc/metro";
import type { MetroStyle, StartTile } from "@nmnmcc/metro";
import type { MouseEvent, ReactElement } from "react";

import { appUrl, entryOf } from "./catalog.js";
import { glyphLogo, tileLogos } from "./glyphs.js";
import { liveBadge, liveQueue, liveUpdatesCleared } from "./live.js";

export interface TileEvents {
  readonly live: boolean;
  readonly clearedAt: number;
  readonly paused: boolean;
  readonly onLaunch: (id: string, from: HTMLElement) => void;
}

interface TileLogos {
  readonly sizes: ReturnType<typeof tileLogos>;
  readonly style: MetroStyle;
}

const logos = new Map<string, TileLogos>();
const logosFor = (id: string): TileLogos => {
  const cached = logos.get(id);
  if (cached) return cached;
  const glyph = entryOf(id).glyph;
  const made: TileLogos = {
    sizes: tileLogos(glyph),
    style: { "--start-tile-glyph": `url("${glyphLogo(glyph, 48, 48, 48)}")` },
  };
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
  const badge = liveBadge(entry.id, events.live, events.clearedAt);
  return (
    <LiveTile
      name={entry.name}
      size={tile.size}
      background={entry.color}
      logo={logo.sizes}
      brandLogo={logo.sizes.small}
      style={logo.style}
      {...(queue ? { queue } : {})}
      {...(badge ? { badge } : {})}
      {...(url ? { href: url } : {})}
      publicSurface={liveUpdatesCleared(events.clearedAt)}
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
