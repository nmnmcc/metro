import { classes, mergeRefs, useEvent, useMetro } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";
import { createPortal } from "react-dom";

import type { TextStyle } from "../text/text.js";
import { createTextFlow } from "./flow.js";
import type { TextFlow, TextTrimming } from "./flow.js";
import type { OverflowState, RichTextRegion } from "./registry.js";

export type { TextTrimming } from "./flow.js";
export type { RichTextRegion } from "./registry.js";

/** Horizontal alignment of every line; `start` and `end` follow the writing direction. */
export type RichTextAlign = "start" | "center" | "end" | "justify";

export interface RichTextProps extends ComponentPropsWithRef<"div"> {
  /** Type ramp style of the text. The default is `body`. */
  textStyle?: TextStyle;
  /** Users can select and copy the text. `true` by default. */
  selectable?: boolean;
  /** Indent of the first line of each paragraph (CSS length, or px). A paragraph continued from a previous box is not indented again. */
  textIndent?: number | string;
  textAlign?: RichTextAlign;
  /** Wrap lines at the box edge. `false` keeps each paragraph on one line. `true` by default. */
  wrap?: boolean;
  /** Most lines this box shows; the box is never taller than that. `0` (default) means no limit. */
  maxLines?: number;
  /** How the end of the chain is cut when content is left over. The default is `none` (whole lines only). */
  trimming?: TextTrimming;
  /**
   * `RichTextOverflow` regions (refs or ids), in reading order, that continue the content that does not fit in
   * this box: the Metro reading view that pans an article across columns of any size and position.
   */
  regions?: readonly RichTextRegion[];
  /** Background of selected text. The default is the accent color. */
  selectionColor?: string;
  /** Runs when content starts or stops continuing past this box. Mirrors `data-overflowing`. */
  onOverflowChange?: (overflowing: boolean) => void;
  /** Runs when the end of the chain starts or stops being cut. Mirrors `data-trimmed`. */
  onTrimmedChange?: (trimmed: boolean) => void;
}

const NO_REGIONS: readonly RichTextRegion[] = [];
const subscribe = (): (() => void) => () => {
  // Each snapshot is constant.
};

/**
 * Metro rich text: read-only formatted text (paragraphs, bold, italic, underline, links, line breaks, inline UI)
 * in the Segoe UI type ramp, selectable by default with accent-colored selection.
 *
 * Children are ordinary HTML flow and phrasing content (`p`, `h1`–`h6`, `strong`, `em`, `u`, `a`, `br`, `img`,
 * `span`), plus `RichTextInlineUI` for live inline controls. With `regions`, `maxLines`, a `trimming` mode or a
 * layout callback, the text is fragmented at the lines the browser lays out: what does not fit in this box
 * continues in each `RichTextOverflow` region in turn, re-flowing on resize, font load and content change. Every
 * word is shown, and read by assistive technology, exactly once and in order.
 */
export function RichText({
  textStyle = "body",
  selectable = true,
  textIndent,
  textAlign = "start",
  wrap = true,
  maxLines = 0,
  trimming = "none",
  regions = NO_REGIONS,
  selectionColor,
  onOverflowChange,
  onTrimmedChange,
  id,
  className,
  style,
  children,
  ref,
  ...props
}: RichTextProps): ReactElement {
  const { dir, theme } = useMetro();
  const fallbackId = useId();
  const root = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [source] = useState(() => (typeof document === "undefined" ? null : document.createElement("div")));
  // The first hydration render must keep the inline server children before switching to a portal.
  const client = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const flowing =
    client &&
    source !== null &&
    (regions.length > 0 ||
      maxLines > 0 ||
      trimming !== "none" ||
      onOverflowChange !== undefined ||
      onTrimmedChange !== undefined);

  const state = useRef<OverflowState>({ overflowing: false, trimmed: false });
  const report = useEvent((next: OverflowState) => {
    const previous = state.current;
    state.current = next;
    if (previous.overflowing !== next.overflowing) onOverflowChange?.(next.overflowing);
    if (previous.trimmed !== next.trimmed) onTrimmedChange?.(next.trimmed);
  });

  const flow = useRef<TextFlow | null>(null);
  useLayoutEffect(() => {
    const element = root.current;
    const box = content.current;
    if (!flowing || !element || !box) return;
    const instance = createTextFlow(
      source,
      { root: element, content: box, maxLines: 0, report },
      { maxLines: 0, trimming: "none", regions: NO_REGIONS, signature: "" },
    );
    flow.current = instance;
    return () => {
      flow.current = null;
      instance.dispose();
    };
  }, [flowing, source, report]);

  // Every render hands the engine its inputs; it re-flows only when one of them changed.
  const signature = [
    textStyle,
    textIndent,
    textAlign,
    wrap,
    selectable,
    selectionColor,
    props.dir ?? dir,
    props.lang,
    theme,
    className,
    JSON.stringify(style ?? {}),
  ].join("|");
  useLayoutEffect(() => {
    flow.current?.update({ maxLines, trimming, regions, signature });
  });

  const rootRef = useMemo(() => mergeRefs(ref, root), [ref]);
  const variables: MetroStyle = {
    "--metro-rich-text-indent": typeof textIndent === "number" ? `${textIndent}px` : textIndent,
    "--metro-rich-text-selection": selectionColor,
  };

  return (
    <div
      {...props}
      id={id ?? fallbackId}
      ref={rootRef}
      className={classes("metro-rich-text", `metro-type--${textStyle}`, className)}
      data-wrap={wrap ? undefined : "false"}
      style={{ ...variables, ...style }}
    >
      <div
        key={flowing ? "flow" : "live"}
        ref={content}
        className="metro-rich-text-content"
        data-text-align={textAlign}
        data-selectable={selectable ? undefined : "false"}
      >
        {flowing ? null : children}
      </div>
      {flowing ? createPortal(children, source) : null}
    </div>
  );
}
