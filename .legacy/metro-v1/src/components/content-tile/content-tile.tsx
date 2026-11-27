import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { classes } from "../../internal/classes.js";
import { Text } from "../text/text.js";

export interface ContentTileProps extends Omit<ComponentPropsWithRef<"a">, "title" | "media"> {
  title: ReactNode;
  description?: ReactNode;
  media?: ReactNode;
}

export function ContentTile({
  title,
  description,
  media,
  className,
  children,
  ...props
}: ContentTileProps): ReactElement {
  return (
    <a {...props} className={classes("metro-target", "metro-tile", className)}>
      {media && <div className="metro-tile-media">{media}</div>}
      <span className="metro-tile-caption">
        <Text roleStyle="item-title">{title}</Text>
        {description && (
          <Text roleStyle="supporting" className="metro-muted">
            {description}
          </Text>
        )}
      </span>
      {children}
    </a>
  );
}
