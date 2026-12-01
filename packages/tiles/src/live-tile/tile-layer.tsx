import type { ReactElement, ReactNode } from "react";

import type { FormFactor, TileSize } from "../content/tile-content.js";
import { PhoneFace } from "./phone-face.js";
import { TileFace } from "./tile-face.js";
import type { TileLayer } from "./use-tile-motion.js";

/** Props for `TileLayerFace`. */
export interface TileLayerFaceProps {
  readonly layer: TileLayer;
  /** `incoming` is the face being shown; `outgoing` faces are still playing their exit. */
  readonly role: "incoming" | "outgoing";
  readonly size: TileSize;
  readonly formFactor: FormFactor;
  /** Steps a phone cycle tile has taken. */
  readonly cycleIndex: number;
  /** Image index per phone mosaic cell. */
  readonly mosaic: readonly number[];
  /** Translated count text for phone tiles. */
  readonly formatCount: (count: number) => string;
  /** Badge drawn beside a phone icon layout. */
  readonly iconBadge?: ReactNode;
  /** Logo for the default face. */
  readonly logo: string | undefined;
}

/** One face on a live tile's stage: a phone tile, a typed layout, or the default logo face. */
export function TileLayerFace({
  layer: { item, side },
  role,
  size,
  formFactor,
  cycleIndex,
  mosaic,
  formatCount,
  iconBadge,
  logo,
}: TileLayerFaceProps): ReactElement {
  return (
    <span
      data-face={item.key}
      className="metro-live-tile-layer"
      data-layer={role}
      data-side={side}
      lang={item.content?.lang}
    >
      {item.phoneTile ? (
        <PhoneFace
          tile={item.phoneTile}
          size={size === "large" ? "wide" : size}
          cycleIndex={cycleIndex}
          formatCount={formatCount}
        />
      ) : item.layout ? (
        <TileFace
          layout={item.layout}
          size={size}
          formFactor={formFactor}
          mosaic={mosaic}
          {...(iconBadge === undefined ? {} : { iconBadge })}
        />
      ) : (
        <span className="metro-tile-face metro-tile-face--default">
          {logo && <img className="metro-tile-image metro-tile-logo" src={logo} alt="" draggable={false} />}
        </span>
      )}
    </span>
  );
}
