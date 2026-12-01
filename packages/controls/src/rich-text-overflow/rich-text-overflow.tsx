import { classes, mergeRefs, useEvent } from "@nmnmcc/metro-core";
import { useId, useLayoutEffect, useMemo, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

import { registerRegion, updateRegion } from "../rich-text/registry.js";
import type { OverflowState } from "../rich-text/registry.js";

export interface RichTextOverflowProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  /** The most lines this region can show. Use `0` for no limit. The default is `0`. */
  maxLines?: number;
  /** Runs when content starts or stops continuing past this region. Mirrors `data-overflowing`. */
  onOverflowChange?: (overflowing: boolean) => void;
  /** Runs when this region ends the chain and starts or stops being cut. Mirrors `data-trimmed`. */
  onTrimmedChange?: (trimmed: boolean) => void;
}

/**
 * Put this box’s ref or `id` in the `RichText` component’s `regions`. It shows the text that did not fit in
 * earlier boxes and uses the same formatting. Set its size and place with CSS, for example in grid cells, columns
 * of different widths, or beside an image. This box has no content of its own. If any box changes size, the text
 * flows through the boxes again. This lets an article pan sideways across columns.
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
  const rootRef = useMemo(() => mergeRefs(ref, root), [ref]);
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
    <div {...props} id={regionId} ref={rootRef} className={classes("metro-rich-text-overflow", className)}>
      <div ref={content} className="metro-rich-text-content" />
    </div>
  );
}
