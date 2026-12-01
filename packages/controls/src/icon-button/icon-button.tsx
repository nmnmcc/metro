import { Icon, classes } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, ReactElement } from "react";

import { withDisabledClick } from "../button/disabled-click.js";

export interface IconButtonProps extends Omit<ComponentPropsWithRef<"button">, "children" | "aria-label"> {
  /** The one-color icon drawn inside the round outline. */
  icon: IconName;
  /** Accessible name. It is shown below the icon when `showLabel` is set, as in an app bar. */
  label: string;
  /** Shows `label` as a caption below the outline. */
  showLabel?: boolean;
}

/**
 * An icon in a round 40 px outline, such as the Back button or an app bar command, with a 48 px input area. The
 * outline fills with the pressed colors while pressed, while open, or when `aria-pressed` is true.
 */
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
      onClick={withDisabledClick(onClick)}
      className={classes("metro-target", "metro-icon-button", showLabel && "metro-icon-button--labeled", className)}
    >
      <span className="metro-icon-button-glyph">
        <Icon name={icon} />
      </span>
      {showLabel && <span className="metro-icon-button-label">{label}</span>}
    </button>
  );
}
