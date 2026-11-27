import { classes } from "@nmnmcc/metro-core";
import { createElement } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

/** Metro type ramp roles (METRO.md §3.1). */
export type TextStyle = "header" | "subheader" | "title" | "subtitle" | "body" | "caption";

export interface TextProps extends ComponentPropsWithRef<"span"> {
  /** Element to render. Pick the semantic level independently of `textStyle`. */
  as?: "span" | "p" | "div" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "strong" | "label";
  textStyle?: TextStyle;
  /** Cut to one line with an ellipsis; the full text shows on hover or focus (METRO.md §3.1). */
  truncate?: boolean;
  /** Use the secondary text color. */
  muted?: boolean;
}

export function Text({
  as = "span",
  textStyle = "body",
  truncate = false,
  muted = false,
  className,
  tabIndex,
  ...props
}: TextProps): ReactElement {
  return createElement(as, {
    ...props,
    tabIndex: truncate ? (tabIndex ?? 0) : tabIndex,
    className: classes(
      "metro-text",
      `metro-type--${textStyle}`,
      truncate && "metro-text--truncate",
      muted && "metro-muted",
      className,
    ),
  });
}
