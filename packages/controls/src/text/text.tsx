import { classes, mergeRefs } from "@nmnmcc/metro-core";
import { useCallback, useState } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

/** Metro type ramp roles. */
export type TextStyle = "header" | "subheader" | "title" | "subtitle" | "body" | "caption";

export interface TextProps extends ComponentPropsWithRef<"span">, Pick<ComponentPropsWithRef<"label">, "htmlFor"> {
  /** Element to render. Pick the semantic level independently of `textStyle`. */
  as?: "span" | "p" | "div" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "strong" | "label";
  textStyle?: TextStyle;
  /** Cut to one line with an ellipsis. Clipped text takes keyboard focus and shows in full on hover or focus. */
  truncate?: boolean;
  /** Use the secondary text color. */
  muted?: boolean;
}

/**
 * Text in one style of the Metro type ramp (`header`, `subheader`, `title`, `subtitle`, `body` or `caption`). Pick the
 * element with `as` for the document outline and the look with `textStyle`. With `truncate`, the text stays on one
 * line with an ellipsis; clipped text takes keyboard focus and shows in full on hover or focus.
 */
export function Text({
  as: Element = "span",
  textStyle = "body",
  truncate = false,
  muted = false,
  className,
  ref,
  tabIndex,
  ...props
}: TextProps): ReactElement {
  const [clipped, setClipped] = useState(false);
  const observeClipping = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    const listeners = new AbortController();
    const { signal } = listeners;
    const measure = (): void => {
      // The expanded layout wraps, so only the collapsed layout measures clipping.
      if (signal.aborted || element.matches(":hover, :focus-within")) return;
      setClipped(element.scrollWidth > element.clientWidth);
    };
    const interactionEnded = (): void => queueMicrotask(measure);
    const resize = new ResizeObserver(measure);
    const contents = new MutationObserver(measure);
    measure();
    resize.observe(element);
    contents.observe(element, {
      childList: true,
      characterData: true,
      subtree: true,
      attributeFilter: ["class", "style", "hidden", "lang", "dir"],
    });
    element.addEventListener("pointerleave", interactionEnded, { signal });
    element.addEventListener("focusout", interactionEnded, { signal });
    element.ownerDocument.fonts.addEventListener("loadingdone", measure, { signal });
    return () => {
      listeners.abort();
      contents.disconnect();
      resize.disconnect();
    };
  }, []);
  const autoTab = truncate && tabIndex === undefined;
  const textRef = useCallback(
    (element: HTMLElement | null) => {
      if (!autoTab && !ref) return;
      return mergeRefs(ref, autoTab ? observeClipping : undefined)(element);
    },
    [autoTab, ref, observeClipping],
  );

  return (
    <Element
      {...props}
      ref={textRef}
      tabIndex={autoTab && clipped ? 0 : tabIndex}
      className={classes(
        "metro-text",
        `metro-type--${textStyle}`,
        truncate && "metro-text--truncate",
        muted && "metro-muted",
        className,
      )}
    />
  );
}
