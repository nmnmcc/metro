import type { ReactElement, SVGProps } from "react";
import { classes } from "../utils/classes.js";
import { directionalIcons, icons } from "./paths.js";
import type { IconName } from "./paths.js";

export interface IconProps extends Omit<
  SVGProps<SVGSVGElement>,
  "name" | "children" | "color" | "fill" | "viewBox" | "width" | "height"
> {
  name: IconName;
  /** Accessible name. Use this, `aria-label`, or `aria-labelledby` for a standalone glyph. */
  label?: string;
}

/**
 * A Metro glyph (Remix Icon). Decorative unless it has an accessible name. Sized by `--metro-icon-size` (1.375rem);
 * directional glyphs mirror in right-to-left layouts.
 */
export function Icon({
  name,
  label,
  className,
  "aria-label": ariaLabel = label,
  "aria-labelledby": ariaLabelledBy,
  ...props
}: IconProps): ReactElement {
  const Glyph = icons[name];
  const named = Boolean(ariaLabelledBy?.trim()) || Boolean(ariaLabel?.trim());
  return (
    <Glyph
      focusable="false"
      role={named ? "img" : undefined}
      aria-hidden={named ? undefined : true}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      {...props}
      className={classes("metro-icon", directionalIcons.has(name) && "metro-icon--directional", className)}
    />
  );
}
