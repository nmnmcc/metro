import type { ComponentPropsWithoutRef, ReactElement } from "react";
import { classes } from "../../internal/classes.js";

export type TextRole = "page-title" | "section-title" | "item-title" | "body" | "supporting" | "action";

export interface TextProps extends ComponentPropsWithoutRef<"span"> {
  as?: "span" | "p" | "h1" | "h2" | "h3" | "h4";
  roleStyle?: TextRole;
  truncate?: boolean;
}

export function Text({
  as: Element = "span",
  roleStyle = "body",
  truncate,
  children,
  className,
  ...props
}: TextProps): ReactElement {
  return (
    <Element
      {...props}
      tabIndex={truncate ? (props.tabIndex ?? 0) : props.tabIndex}
      className={classes("metro-text", `metro-text--${roleStyle}`, truncate && "metro-truncate", className)}
    >
      {children}
    </Element>
  );
}
