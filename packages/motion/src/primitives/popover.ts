import { createMotionController } from "./controller.js";
import { groupMotion, startMotion } from "./run.js";
import type { MotionPlayback } from "./run.js";
import { curves, durations } from "./timing.js";

interface PopoverMotionOptions {
  /** Starting translation for the entrance. Omit it for a fade only. */
  from?: string;
  /** Length of the entrance slide in ms. The default is 367. */
  enterDuration?: number;
  /** Length of the exit fade in ms. The default is 83. */
  exitDuration?: number;
}

/** A listener may cancel the toggle after an earlier check, so read the flag again each time. */
function vetoed(event: Event): boolean {
  return event.defaultPrevented;
}

/**
 * Animates the visual part of a native popover toggle. Opening slides from `from` while it fades in quickly, so it can
 * take input at once. Closing is a very short fade. The browser owns the top-layer state.
 */
export function startPopoverMotion(
  element: HTMLElement,
  open: boolean,
  { from, enterDuration = durations.popupMove, exitDuration = durations.popupFade }: PopoverMotionOptions = {},
): MotionPlayback {
  if (!open) {
    return startMotion(element, [{ opacity: 1 }, { opacity: 0 }], {
      duration: exitDuration,
      easing: curves.linear,
      fill: "forwards",
    });
  }
  const fade = startMotion(element, [{ opacity: 0 }, { opacity: 1 }], {
    duration: durations.popupFade,
    easing: curves.linear,
  });
  if (from === undefined) return fade;
  return groupMotion([
    fade,
    startMotion(element, [{ translate: from }, { translate: "0 0" }], {
      duration: enterDuration,
      easing: curves.decelerate,
    }),
  ]);
}

interface PopoverLifecycle {
  /** Starts the motion for a toggle. It may cancel the toggle with `event.preventDefault()`. */
  play: (opening: boolean, event: ToggleEvent) => MotionPlayback | undefined;
  /** Runs after the browser has changed the popover's top-layer state. */
  onToggle?: (open: boolean) => void;
}

/** Binds playback and interactivity to the native top-layer state. */
export function bindPopoverMotion(
  element: HTMLElement,
  lifecycle: PopoverLifecycle | PopoverLifecycle["play"],
): () => void {
  const { play, onToggle } = typeof lifecycle === "function" ? { play: lifecycle, onToggle: undefined } : lifecycle;
  const controller = createMotionController();
  const initialInert = element.inert;
  const initialHidden = element.getAttribute("aria-hidden");
  let attached = true;
  const setInteractive = (open: boolean): void => {
    element.inert = !open || initialInert;
    if (open && initialHidden !== null) element.setAttribute("aria-hidden", initialHidden);
    else if (open) element.removeAttribute("aria-hidden");
    else element.setAttribute("aria-hidden", "true");
  };
  setInteractive(element.matches(":popover-open"));

  const beforeToggle = (event: Event): void => {
    if (!(event instanceof ToggleEvent) || event.target !== element || vetoed(event)) return;
    const opening = event.newState === "open";
    const next = play(opening, event);
    if (vetoed(event)) {
      next?.cancel();
      return;
    }
    setInteractive(opening);
    controller.replace(next, controller.cancel);
    // A later beforetoggle listener may veto the opening.
    if (opening)
      queueMicrotask(() => {
        if (!attached || !vetoed(event) || element.matches(":popover-open")) return;
        setInteractive(false);
        controller.cancel();
      });
  };
  const toggle = (event: Event): void => {
    if (!(event instanceof ToggleEvent) || event.target !== element) return;
    const open = event.newState === "open";
    if (open !== element.matches(":popover-open")) return;
    setInteractive(open);
    onToggle?.(open);
  };
  element.addEventListener("beforetoggle", beforeToggle);
  element.addEventListener("toggle", toggle);
  return () => {
    attached = false;
    element.removeEventListener("beforetoggle", beforeToggle);
    element.removeEventListener("toggle", toggle);
    controller.cancel();
    element.inert = initialInert;
    if (initialHidden === null) element.removeAttribute("aria-hidden");
    else element.setAttribute("aria-hidden", initialHidden);
  };
}
