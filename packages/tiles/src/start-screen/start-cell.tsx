import { Icon } from "@nmnmcc/metro-core";
import { curves, durations, startMotion, useMotionChange } from "@nmnmcc/metro-motion";
import { useRef } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

/** One tile's cell in a Start grid. Its scale eases between the rest, lifted and dragged sizes. */
export function StartCell({ scale, ...props }: ComponentPropsWithRef<"li"> & { scale: number }): ReactElement {
  const cell = useRef<HTMLLIElement>(null);
  useMotionChange(cell, scale, (element, next, before) =>
    startMotion(element, [{ "--metro-start-scale": before }, { "--metro-start-scale": next }], {
      duration: durations.standard,
      easing: curves.decelerate,
    }),
  );
  return <li {...props} ref={cell} />;
}

/** The selection mark of a tile: a frame and a check in the top end corner. Hidden until the tile is selected. */
export function SelectionMark(): ReactElement {
  return (
    <span className="metro-start-mark" aria-hidden="true">
      <span className="metro-start-mark-corner">
        <Icon name="check" />
      </span>
    </span>
  );
}

/**
 * A gap between groups, and after the last one, where a dragged tile starts a new group. It opens wider with a bar
 * when the tile is over it.
 */
export function NewGroupGap({ index, targeted }: { index: number; targeted: boolean }): ReactElement {
  return (
    <div
      className="metro-start-new-group"
      aria-hidden="true"
      data-start-new-group={index}
      data-drop-target={targeted ? "" : undefined}
    />
  );
}
