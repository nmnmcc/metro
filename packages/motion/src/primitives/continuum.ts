import { reducedMotion, run } from "./run.js";
import type { MotionOptions } from "./run.js";
import { curves, durations } from "./timing.js";

/** A captured element, ready to fly to its counterpart on the next page. */
export interface ContinuumSnapshot {
  readonly rect: DOMRect;
  readonly html: string;
  readonly style: Readonly<{
    font: string;
    color: string;
    letterSpacing: string;
    lineHeight: string;
    whiteSpace: string;
  }>;
}

/**
 * Continuum, part 1: records the selected item's text before the old page leaves. The source element is hidden
 * for the rest of the exit so only its flying copy is seen.
 */
export function captureContinuum(source: Element): ContinuumSnapshot {
  const computed = getComputedStyle(source);
  const snapshot: ContinuumSnapshot = {
    rect: source.getBoundingClientRect(),
    html: source.innerHTML,
    style: {
      font: computed.font,
      color: computed.color,
      letterSpacing: computed.letterSpacing,
      lineHeight: computed.lineHeight,
      whiteSpace: "nowrap",
    },
  };
  if (source instanceof HTMLElement) source.style.visibility = "hidden";
  return snapshot;
}

/**
 * Continuum, part 2: the captured text flies from where it was to `target` (usually the next page's title),
 * scaling from the source font size to the target's. The target is revealed when the flight lands.
 */
export async function landContinuum(
  snapshot: ContinuumSnapshot,
  target: Element,
  options: MotionOptions = {},
): Promise<void> {
  if (reducedMotion() || !(target instanceof HTMLElement)) return;
  const to = target.getBoundingClientRect();
  const from = snapshot.rect;
  const flyer = target.ownerDocument.createElement("div");
  flyer.setAttribute("aria-hidden", "true");
  flyer.innerHTML = snapshot.html;
  Object.assign(flyer.style, {
    ...snapshot.style,
    position: "fixed",
    insetBlockStart: "0",
    insetInlineStart: "0",
    left: "0",
    top: "0",
    margin: "0",
    pointerEvents: "none",
    zIndex: "2147483647",
    transformOrigin: "0 0",
  });
  (target.closest(".metro-provider") ?? target.ownerDocument.body).append(flyer);
  const scale = to.height / Math.max(1, from.height);
  target.style.visibility = "hidden";
  try {
    await run(
      flyer,
      [
        { transform: `translate(${from.left}px, ${from.top}px) scale(1)`, opacity: 1 },
        {
          transform: `translate(${(from.left + to.left) / 2}px, ${from.top + (to.top - from.top) * 0.35}px) scale(${(1 + scale) / 2})`,
          opacity: 1,
          offset: 0.4,
        },
        { transform: `translate(${to.left}px, ${to.top}px) scale(${scale})`, opacity: 1 },
      ],
      { duration: durations.turnstileIn + 100, easing: curves.exponentialOut },
      options,
    );
  } finally {
    flyer.remove();
    target.style.visibility = "";
  }
}

/** Restores a source hidden by `captureContinuum` (for example, when navigation is canceled). */
export function releaseContinuum(source: Element): void {
  if (source instanceof HTMLElement) source.style.visibility = "";
}
