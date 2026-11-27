import { Icon, classes } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, ReactElement } from "react";

export interface LinkProps extends ComponentPropsWithRef<"a"> {
  /** Accessible suffix for links that leave the app, e.g. "(opens in a new tab)". Adds an external glyph. */
  externalLabel?: string;
}

/**
 * Borderless text link in the accent color. A real anchor, so open-in-new-tab and other browser behaviors work;
 * `@nmnmcc/metro-router` provides a typed, router-aware variant.
 */
export function Link({ className, children, externalLabel, rel, target, ...props }: LinkProps): ReactElement {
  return (
    <a
      {...props}
      target={target}
      rel={rel ?? (target === "_blank" ? "noopener" : undefined)}
      className={classes("metro-target", "metro-link", className)}
    >
      {children}
      {externalLabel && (
        <>
          <Icon name="external" />
          <span className="metro-visually-hidden"> {externalLabel}</span>
        </>
      )}
    </a>
  );
}
