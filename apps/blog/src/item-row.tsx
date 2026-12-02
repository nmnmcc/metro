import type { ReactElement } from "react";

import { daysLeft, savedTime } from "./dates.js";
import { thumbnailUrl } from "./library.js";
import type { SavedItem } from "./library.js";
import { keepDeletedDays } from "./store.js";

export function sourceInitial(source: string): string {
  return Array.from(source.replace(/^the\s+/iu, "").trim())[0]?.toLocaleUpperCase("en") ?? "?";
}

/** The square or 3:2 picture beside an item: its thumbnail, or a block in the app color with the source's initial. */
export function Thumbnail({ item, show }: { item: SavedItem; show: boolean }): ReactElement {
  if (show && item.image) {
    return <img className="rl-thumb" src={thumbnailUrl(item.image)} alt="" loading="lazy" decoding="async" />;
  }
  return (
    <span className="rl-thumb rl-thumb--initial" aria-hidden="true">
      {sourceInitial(item.source)}
    </span>
  );
}

export function ItemRow({
  item,
  now,
  showThumbnails,
}: {
  item: SavedItem;
  now: number;
  showThumbnails: boolean;
}): ReactElement {
  const left = item.deletedAt === null ? 0 : daysLeft(item.deletedAt, keepDeletedDays, now);
  const when =
    item.deletedAt === null ? savedTime(item.savedAt, now) : `Removed in ${left} ${left === 1 ? "day" : "days"}`;
  return (
    <div className="rl-item">
      <Thumbnail item={item} show={showThumbnails} />
      <div className="rl-item-text">
        <span className="rl-item-title">{item.title}</span>
        <span className="rl-item-meta">
          <span className="rl-item-source">{item.source}</span>
          <span className="rl-item-time">{when}</span>
        </span>
        {item.description && <span className="rl-item-description">{item.description}</span>}
      </div>
    </div>
  );
}
