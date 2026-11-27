import { Icon, classes } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, ReactElement } from "react";

export interface IconButtonProps extends Omit<ComponentPropsWithRef<"button">, "children" | "aria-label"> {
  icon: IconName;
  /** Accessible name; shown below the glyph when `showLabel` is set (app bar style). */
  label: string;
  showLabel?: boolean;
}

/** A glyph in a round outline (Back button, app bar button), with a 48px input area. */
export function IconButton({
  icon,
  label,
  showLabel = false,
  type = "button",
  className,
  onClick,
  ...props
}: IconButtonProps): ReactElement {
  return (
    <button
      {...props}
      type={type}
      aria-label={label}
      onClick={(event) => {
        if (event.currentTarget.getAttribute("aria-disabled") === "true") {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onClick?.(event);
      }}
      className={classes("metro-target", "metro-icon-button", showLabel && "metro-icon-button--labeled", className)}
    >
      <span className="metro-icon-button-glyph">
        <Icon name={icon} />
      </span>
      {showLabel && <span className="metro-icon-button-label">{label}</span>}
    </button>
  );
}
