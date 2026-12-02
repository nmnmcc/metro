import { motionPreference, startMotion } from "./run.js";
import type { MotionPlayback } from "./run.js";
import { curves, durations } from "./timing.js";

const targetSelector = ".metro-press, .metro-context-menu[data-platform='phone'] .metro-menu-item";
const disabledSelector = ":disabled, [aria-disabled='true'], [data-disabled]";

/** Handles feedback on press for controls and portaled menus inside a Metro provider. */
export function bindPressMotion(root: HTMLElement): () => void {
  const view = root.ownerDocument.defaultView;
  if (!view) return () => {};
  const preference = motionPreference(view);
  const presses = new Map<number, HTMLElement>();
  const active = new Map<HTMLElement, MotionPlayback>();
  const hasPress = (element: HTMLElement): boolean => Array.from(presses.values()).includes(element);
  const play = (element: HTMLElement, pressed: boolean): void => {
    const playback = startMotion(
      element,
      [{ "--metro-press-scale": pressed ? 1 : 0.975 }, { "--metro-press-scale": pressed ? 0.975 : 1 }],
      {
        duration: durations.quick,
        easing: curves.decelerate,
        fill: pressed ? "forwards" : "none",
      },
    );
    active.set(element, playback);
    if (!pressed) {
      void (async () => {
        await playback.finished;
        if (active.get(element) === playback) active.delete(element);
      })();
    }
  };
  const down = (event: PointerEvent): void => {
    if (
      preference?.matches ||
      event.button !== 0 ||
      !event.isPrimary ||
      presses.has(event.pointerId) ||
      !(event.target instanceof view.Element)
    )
      return;
    const element = event.target.closest<HTMLElement>(targetSelector);
    if (!element || element.dataset["metroPress"] === "managed") return;
    if (element.closest(".metro-provider") !== root || element.closest(disabledSelector)) return;
    if (!hasPress(element)) play(element, true);
    presses.set(event.pointerId, element);
  };
  const release = (event: PointerEvent): void => {
    const element = presses.get(event.pointerId);
    if (!element) return;
    presses.delete(event.pointerId);
    if (hasPress(element)) return;
    if (element.isConnected) play(element, false);
    else {
      active.get(element)?.cancel();
      active.delete(element);
    }
  };
  const out = (event: PointerEvent): void => {
    const element = presses.get(event.pointerId);
    if (!element || (event.relatedTarget instanceof view.Node && element.contains(event.relatedTarget))) return;
    release(event);
  };
  const reset = (): void => {
    presses.clear();
    for (const playback of active.values()) playback.cancel();
    active.clear();
  };
  const reduce = (event: MediaQueryListEvent): void => {
    if (event.matches) reset();
  };
  root.addEventListener("pointerdown", down, true);
  root.addEventListener("pointerout", out, true);
  view.addEventListener("pointerup", release, true);
  view.addEventListener("pointercancel", release, true);
  view.addEventListener("lostpointercapture", release, true);
  view.addEventListener("blur", reset);
  preference?.addEventListener("change", reduce);
  return () => {
    root.removeEventListener("pointerdown", down, true);
    root.removeEventListener("pointerout", out, true);
    view.removeEventListener("pointerup", release, true);
    view.removeEventListener("pointercancel", release, true);
    view.removeEventListener("lostpointercapture", release, true);
    view.removeEventListener("blur", reset);
    preference?.removeEventListener("change", reduce);
    reset();
  };
}
