import type { SyntheticEvent } from "react";

/** Calls `theirs` and then `ours` unless `theirs` prevented the default action. */
export function composeHandlers<E extends SyntheticEvent | Event>(
  theirs: ((event: E) => void) | undefined,
  ours: (event: E) => void,
): (event: E) => void {
  return (event) => {
    theirs?.(event);
    if (!event.defaultPrevented) ours(event);
  };
}
