import { classes } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, ReactElement } from "react";

export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  /** `accent` fills the button with the accent color for the page's main action. */
  variant?: "default" | "accent";
}

/** Standard rectangular Metro button: square corners, 2px border, inverted when pressed, shrinks on press. */
export function Button({ variant = "default", type = "button", className, ...props }: ButtonProps): ReactElement {
  return (
    <button
      {...props}
      type={type}
      className={classes(
        "metro-target",
        "metro-press",
        "metro-button",
        variant === "accent" && "metro-button--accent",
        className,
      )}
    />
  );
}
