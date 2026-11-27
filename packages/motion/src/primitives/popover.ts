import { createMotionController } from "./controller.js";
import { startMotion } from "./run.js";
import type { MotionPlayback } from "./run.js";
import { curves, durations } from "./timing.js";

interface PopoverMotionOptions {
  /** Starting translation for the entrance. Omit it for a fade only. */
  from?: string;
  enterDuration?: number;
  exitDuration?: number;
}

/** Animates the visual part of a native popover toggle. The browser owns its top-layer state. */
export function startPopoverMotion(
  element: HTMLElement,
  open: boolean,
  { from, enterDuration = durations.standard, exitDuration = durations.quick }: PopoverMotionOptions = {},
): MotionPlayback {
  return startMotion(
    element,
    [
      { opacity: open ? 0 : 1, ...(from === undefined ? {} : { translate: open ? from : "0 0" }) },
      { opacity: open ? 1 : 0, ...(from === undefined ? {} : { translate: "0 0" }) },
    ],
    {
      duration: open ? enterDuration : exitDuration,
      easing: open ? curves.decelerate : curves.linear,
      fill: open ? "none" : "forwards",
    },
  );
}

interface PopoverLifecycle {
  play: (opening: boolean, event: ToggleEvent) => MotionPlayback | undefined;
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
    if (!(event instanceof ToggleEvent) || event.target !== element || event.defaultPrevented) return;
    const opening = event.newState === "open";
    const next = play(opening, event);
    if (event.defaultPrevented) {
      next?.cancel();
      return;
    }
    setInteractive(opening);
    controller.replace(next, controller.cancel);
    // A later beforetoggle listener may veto the opening.
    if (opening) queueMicrotask(() => {
      if (!attached || !event.defaultPrevented || element.matches(":popover-open")) return;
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
