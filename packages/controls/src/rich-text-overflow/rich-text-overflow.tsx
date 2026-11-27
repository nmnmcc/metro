import { classes, mergeRefs, useEvent } from "@nmnmcc/metro-core";
import { useId, useLayoutEffect, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";
import { registerRegion, updateRegion } from "../rich-text/registry.js";
import type { OverflowState } from "../rich-text/registry.js";

export interface RichTextOverflowProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  /** Most lines this region shows. `0` (default) means no limit. */
  maxLines?: number;
  /** Called when content starts or stops continuing past this region. Mirrors `data-overflowing`. */
  onOverflowChange?: (overflowing: boolean) => void;
  /** Called when this region ends the chain and starts or stops being cut. Mirrors `data-trimmed`. */
  onTrimmedChange?: (trimmed: boolean) => void;
}

/**
 * A region that continues a `RichText`: list its ref or `id` in the RichText's `regions` and it shows the content
 * that did not fit in the boxes before it, in the RichText's text formatting. Size and place it with ordinary CSS
 * (grid cells, columns of different widths, a box beside an image); it has no content of its own. The text
 * re-flows when any box of the chain changes size, so a Metro article can pan horizontally across columns.
 */
export function RichTextOverflow({
  maxLines = 0,
  onOverflowChange,
  onTrimmedChange,
  id,
  className,
  ref,
  ...props
}: RichTextOverflowProps): ReactElement {
  const fallbackId = useId();
  const regionId = id ?? fallbackId;
  const root = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const state = useRef<OverflowState>({ overflowing: false, trimmed: false });
  const report = useEvent((next: OverflowState) => {
    const previous = state.current;
    state.current = next;
    if (previous.overflowing !== next.overflowing) onOverflowChange?.(next.overflowing);
    if (previous.trimmed !== next.trimmed) onTrimmedChange?.(next.trimmed);
  });

  useLayoutEffect(() => {
    const element = root.current;
    const box = content.current;
    if (!element || !box) return;
    return registerRegion({ root: element, content: box, report });
  }, [report]);
  useLayoutEffect(() => {
    if (root.current) updateRegion(root.current, regionId, maxLines);
  }, [regionId, maxLines]);

  return (
    <div {...props} id={regionId} ref={mergeRefs(ref, root)} className={classes("metro-rich-text-overflow", className)}>
      <div ref={content} className="metro-rich-text-content" />
    </div>
  );
}
