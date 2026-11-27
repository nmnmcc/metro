import { Text } from "@nmnmcc/metro-controls";
import { classes } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";

export interface ContentTileProps extends Omit<ComponentPropsWithRef<"a">, "title" | "media"> {
  /** Item title (METRO.md §3.1 item title role). */
  title: ReactNode;
  /** Supporting text under the title. */
  description?: ReactNode;
  /** Thumbnail; keep one aspect ratio and crop rule for tiles of the same kind (METRO.md §3.2). */
  media?: ReactNode;
  /** Selected state (shown with an accent outline and selected caption fill). */
  selected?: boolean;
}

/**
 * Content tile on the canvas (METRO.md §9.2): one target that opens its content, aligned to the content grid,
 * with a thumbnail, item title and supporting text. Flat, square, no shadow.
 */
export function ContentTile({ title, description, media, selected, className, children, ...props }: ContentTileProps): ReactElement {
  return (
    <a
      {...props}
      {...(selected === undefined ? {} : { "data-selected": selected })}
      className={classes("metro-target", "metro-content-tile", className)}
    >
      {media && <span className="metro-content-tile-media">{media}</span>}
      <span className="metro-content-tile-caption">
        <Text textStyle="subtitle">{title}</Text>
        {description && (
          <Text textStyle="caption" muted>
            {description}
          </Text>
        )}
      </span>
      {children}
    </a>
  );
}
