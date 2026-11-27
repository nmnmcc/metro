import type { ComponentPropsWithRef, ReactElement } from "react";
import { classes } from "../../internal/classes.js";
import { Icon } from "../icon/icon.js";

export interface LinkProps extends ComponentPropsWithRef<"a"> {
  externalLabel?: string;
}

export function Link({ className, children, externalLabel, ...props }: LinkProps): ReactElement {
  return (
    <a
      {...props}
      rel={props.rel ?? (props.target === "_blank" ? "noopener" : undefined)}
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
