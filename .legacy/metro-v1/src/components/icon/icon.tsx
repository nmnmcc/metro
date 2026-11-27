import type { ReactElement } from "react";
import { classes } from "../../internal/classes.js";
import type { IconName } from "./paths.js";
import { iconPaths } from "./paths.js";

export type { IconName } from "./paths.js";

export interface IconProps {
  name: IconName;
  className?: string;
}

export function Icon({ name, className }: IconProps): ReactElement {
  return (
    <svg
      className={classes("metro-icon", (name === "back" || name === "next") && "metro-icon--directional", className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}
