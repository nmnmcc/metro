import type { MouseEvent, MouseEventHandler } from "react";

/**
 * Wraps a button's click handler so a button marked `aria-disabled="true"` stays focusable but does not act: the
 * click is stopped before it reaches `onClick` or submits a form.
 */
export function withDisabledClick<T extends HTMLElement>(
  onClick: MouseEventHandler<T> | undefined,
): MouseEventHandler<T> {
  return (event: MouseEvent<T>) => {
    if (event.currentTarget.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  };
}
