import { Icon, classes } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";

import { starFill } from "./rating-logic.js";

/** Default spoken description: "Rated 4.5 out of 5". */
function ratedLabel(value: number, max: number): string {
  return `Rated ${value} out of ${max}`;
}

export interface RatingDisplayProps extends Omit<ComponentPropsWithRef<"span">, "children" | "role"> {
  /** The rating to show, with fractions filling part of a star. */
  value: number;
  /** Number of stars. The default is 5. */
  max?: number;
  /** Text after the stars, such as a review count. */
  count?: ReactNode;
  /** Spoken description of the rating. The default is "Rated 4.5 out of 5". */
  getLabel?: (value: number, max: number) => string;
}

/**
 * A small read-only row of stars for lists and tiles, such as a hotel's or an app's average rating. The stars use
 * the current text color with fractions filled partly, and assistive technology reads one label for the row.
 * Use `Rating` when the user can rate.
 */
export function RatingDisplay({
  value,
  max: maxProp = 5,
  count,
  getLabel = ratedLabel,
  className,
  ...props
}: RatingDisplayProps): ReactElement {
  const max = Number.isFinite(maxProp) && maxProp >= 1 ? Math.floor(maxProp) : 5;
  const rating = Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0;
  return (
    <span {...props} className={classes("metro-rating-display", className)}>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- The star glyphs read as one image with one label. */}
      <span role="img" aria-label={getLabel(rating, max)} className="metro-rating-display-stars">
        {Array.from({ length: max }, (_, index) => {
          const fill = starFill(index, "average", rating, rating);
          const style: MetroStyle = { "--metro-rating-fill": fill };
          return (
            <span
              key={index + 1}
              className="metro-rating-star"
              data-fill={fill === 1 ? "full" : fill === 0 ? "empty" : "partial"}
              style={style}
            >
              <Icon name="star" className="metro-rating-empty" />
              <Icon name="star-fill" className="metro-rating-full" />
            </span>
          );
        })}
      </span>
      {count !== undefined && count !== null && <span className="metro-rating-display-count">{count}</span>}
    </span>
  );
}
