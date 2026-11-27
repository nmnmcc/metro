import type { ComponentPropsWithRef, ReactElement } from "react";
import { classes } from "../../internal/classes.js";

export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  variant?: "default" | "primary" | "quiet" | "danger";
}

export function Button({ className, variant = "default", type = "button", ...props }: ButtonProps): ReactElement {
  return (
    <button
      {...props}
      type={type}
      className={classes("metro-target", "metro-button", `metro-button--${variant}`, className)}
    />
  );
}
