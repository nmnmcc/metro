import { classes, mergeRefs } from "@nmnmcc/metro-core";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";
import { createPortal } from "react-dom";

import { inlineHosts } from "./inline-host.js";

export interface RichTextInlineUIProps extends ComponentPropsWithRef<"span"> {}

/**
 * Interactive UI (a button, an image with a caption, a control) placed inline in rich text. It sits on the
 * baseline like an icon and never splits across boxes. Its children stay live React content even when the
 * `RichText` lays its text out across linked overflow boxes: they render into one host element that moves into
 * whichever box shows this inline, so state, focus and handlers are kept.
 */
export function RichTextInlineUI({ children, className, ref, ...props }: RichTextInlineUIProps): ReactElement {
  const [host] = useState(() => {
    if (typeof document === "undefined") return null;
    const element = document.createElement("span");
    element.className = "metro-rich-text-inline-ui-host";
    return element;
  });
  const placeholder = useRef<HTMLSpanElement>(null);
  const placeholderRef = useMemo(() => mergeRefs(ref, placeholder), [ref]);
  useLayoutEffect(() => {
    const element = placeholder.current;
    if (!element || !host) return;
    inlineHosts.set(element, host);
    if (!host.parentNode) element.append(host);
    return () => {
      inlineHosts.delete(element);
      host.remove();
    };
  }, [host]);
  return (
    <span
      {...props}
      ref={placeholderRef}
      data-metro-inline-ui=""
      className={classes("metro-rich-text-inline-ui", className)}
    >
      {host && createPortal(children, host)}
    </span>
  );
}
