import type { ReactElement } from "react";
import { phoneTileCount } from "../content/phone-tile.js";
import type { PhoneTile } from "../content/phone-tile.js";
import { TileImg } from "./tile-face.js";

export interface PhoneFaceProps {
  tile: PhoneTile;
  size: "small" | "medium" | "wide";
  /** Index of the photo a cycle tile shows. */
  cycleIndex: number;
  /** Translated count text. */
  formatCount: (count: number) => string;
}

function Count({
  count,
  formatCount,
  className = "metro-phone-tile-count",
}: {
  count: number;
  formatCount: (count: number) => string;
  className?: string;
}): ReactElement | null {
  return count > 0 ? <span className={className}>{formatCount(count)}</span> : null;
}

/**
 * Draws a phone tile style. Flip tiles render front and back faces (`.metro-tile-flip`), cycle tiles a column of
 * photos the tile slides through, iconic tiles an icon with its count.
 */
export function PhoneFace({ tile, size, cycleIndex, formatCount }: PhoneFaceProps): ReactElement {
  const count = phoneTileCount(tile.count);
  const title = size === "small" || !tile.title ? null : <span className="metro-phone-tile-title">{tile.title}</span>;

  if (tile.style === "flip") {
    if (size === "small") {
      return (
        <span className="metro-tile-face" data-style="flip">
          <TileImg image={tile.smallImage} className="metro-tile-image--fill" />
          <Count count={count} formatCount={formatCount} />
        </span>
      );
    }
    const back =
      size === "wide"
        ? {
            title: tile.back?.title,
            body: tile.wideBack?.body ?? tile.back?.body,
            image: tile.wideBack?.image ?? tile.back?.image,
          }
        : tile.back;
    return (
      <span className="metro-tile-flip" data-style="flip">
        <span className="metro-tile-face metro-tile-face--front">
          <TileImg
            image={size === "wide" ? (tile.wideImage ?? tile.image) : tile.image}
            className="metro-tile-image--fill"
          />
          <Count count={count} formatCount={formatCount} />
          {title}
        </span>
        <span className="metro-tile-face metro-tile-face--back">
          <TileImg image={back?.image} className="metro-tile-image--fill" />
          {back?.body && <span className="metro-phone-tile-back">{back.body}</span>}
          {back?.title && <span className="metro-phone-tile-title">{back.title}</span>}
        </span>
      </span>
    );
  }

  if (tile.style === "cycle") {
    if (size === "small" || tile.images.length === 0) {
      return (
        <span className="metro-tile-face" data-style="cycle">
          <TileImg image={tile.smallImage} className="metro-tile-image--fill" />
          <Count count={count} formatCount={formatCount} />
          {title}
        </span>
      );
    }
    return (
      <span className="metro-tile-face" data-style="cycle">
        <span className="metro-tile-cycle" style={{ translate: `0 ${-(cycleIndex % tile.images.length) * 100}%` }}>
          {[...tile.images, tile.images[0]].map((image, index) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: photos are positional; the last repeats the first for a seamless loop
              key={index}
              className="metro-tile-cycle-item"
            >
              <TileImg image={image} className="metro-tile-image--fill" />
            </span>
          ))}
        </span>
        <Count count={count} formatCount={formatCount} />
        {title}
      </span>
    );
  }

  const lines = tile.lines?.filter(Boolean) ?? [];
  const withLines = size === "wide" && lines.length > 0;
  const icon = size === "small" || withLines ? (tile.smallIcon ?? tile.icon) : (tile.icon ?? tile.smallIcon);
  return (
    <span className="metro-tile-face" data-style="iconic" data-lines={withLines ? "" : undefined}>
      {withLines && (
        <span className="metro-tile-text">
          {lines.map((line, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
            <span key={index} className={index === 0 ? "metro-tile-heading" : "metro-tile-line"}>
              {line}
            </span>
          ))}
        </span>
      )}
      <span className="metro-tile-icon-group" data-size={size}>
        <TileImg image={icon} className="metro-tile-icon" />
        <Count count={count} formatCount={formatCount} className="metro-tile-icon-count" />
      </span>
      {title}
    </span>
  );
}
