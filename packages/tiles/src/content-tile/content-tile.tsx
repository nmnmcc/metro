import { Text } from "@nmnmcc/metro-controls";
import { classes } from "@nmnmcc/metro-core";
import { useId } from "react";
import type { ComponentPropsWithRef, MouseEvent, ReactElement, ReactNode } from "react";

export interface ContentTileProps extends Omit<ComponentPropsWithRef<"a">, "title" | "media"> {
  /** Item title. */
  title: ReactNode;
  /** Supporting text under the title. */
  description?: ReactNode;
  /** Thumbnail; keep one aspect ratio and crop rule for tiles of the same kind. */
  media?: ReactNode;
  /** Selection (shown with an accent outline and selected caption fill). */
  selected?: boolean;
  /** Accessible text for the selection. Localize this with the tile's content. */
  selectedLabel?: string;
}

function preventActivation(event: MouseEvent<HTMLAnchorElement>): void {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * Content tile on the canvas: one target that opens its content, aligned to the content grid, with a thumbnail,
 * item title and supporting text. Flat, square, no shadow.
 */
export function ContentTile({
  title,
  description,
  media,
  selected,
  selectedLabel = "Selected",
  "aria-describedby": describedBy,
  "aria-disabled": ariaDisabled,
  className,
  children,
  href,
  role,
  onClickCapture,
  onAuxClickCapture,
  ...props
}: ContentTileProps): ReactElement {
  const disabled = ariaDisabled === true || ariaDisabled === "true";
  const selectionId = useId();
  const descriptionIds = selected ? [describedBy, selectionId].filter(Boolean).join(" ") : describedBy;
  return (
    <a
      {...props}
      aria-describedby={descriptionIds}
      aria-disabled={ariaDisabled}
      href={disabled ? undefined : href}
      role={role ?? (disabled ? "link" : undefined)}
      onClickCapture={disabled ? preventActivation : onClickCapture}
      onAuxClickCapture={disabled ? preventActivation : onAuxClickCapture}
      {...(selected === undefined ? {} : { "data-selected": selected })}
      className={classes("metro-target", "metro-content-tile", className)}
    >
      {media || typeof media === "number" || typeof media === "bigint" ? (
        <span className="metro-content-tile-media">{media}</span>
      ) : null}
      <span className="metro-content-tile-caption">
        <Text textStyle="subtitle">{title}</Text>
        {description || typeof description === "number" || typeof description === "bigint" ? (
          <Text textStyle="caption" muted>
            {description}
          </Text>
        ) : null}
      </span>
      {children}
      {selected && (
        <span id={selectionId} hidden>
          {selectedLabel}
        </span>
      )}
    </a>
  );
}
