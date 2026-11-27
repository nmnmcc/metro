import type { ReactElement, SVGProps } from "react";
import { classes } from "../utils/classes.js";
import { directionalIcons, icons } from "./paths.js";
import type { IconName } from "./paths.js";

export interface IconProps extends Omit<
  SVGProps<SVGSVGElement>,
  "name" | "children" | "color" | "fill" | "viewBox" | "width" | "height"
> {
  name: IconName;
  /** Accessible name. Omit for decorative glyphs next to a visible label (the default). */
  label?: string;
}

/**
 * A Metro glyph (Remix Icon). Decorative unless `label` is given. Sized by `--metro-icon-size` (1.375rem);
 * directional glyphs mirror in right-to-left layouts.
 */
export function Icon({ name, label, className, ...props }: IconProps): ReactElement {
  const Glyph = icons[name];
  return (
    <Glyph
      focusable="false"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      {...props}
      className={classes("metro-icon", directionalIcons.has(name) && "metro-icon--directional", className)}
    />
  );
}
