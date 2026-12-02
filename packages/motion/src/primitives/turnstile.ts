import { groupMotion, ignoreResult, inlineSign, readingOrder, startMotion } from "./run.js";
import type { MotionOptions, MotionPlayback } from "./run.js";
import { curves, durations } from "./timing.js";

export type TurnstileMode = "forward-in" | "forward-out" | "backward-in" | "backward-out";

export interface TurnstileOptions extends MotionOptions {
  /** Feather: stagger elements top to bottom so the page peels away like a door (feathered turnstile). */
  feather?: boolean;
  /** Delay between feathered elements, in ms. */
  stagger?: number;
}

/**
 * Rotation (deg) at the start and end of each mode around a hinge on the start edge:
 * forward in −80→0, forward out 0→50, backward in 50→0, backward out 0→−80.
 */
const angles: Readonly<Record<TurnstileMode, readonly [number, number]>> = {
  "forward-in": [-80, 0],
  "forward-out": [0, 50],
  "backward-in": [50, 0],
  "backward-out": [0, -80],
};

const activeHinges = new WeakMap<
  Element,
  { origin: string; sign: number; viewport: number; playback: MotionPlayback }
>();

/**
 * Turnstile page transition: elements swing in or out around a vertical hinge on the screen's start edge.
 * The hinge is the viewport's start edge, so every element turns as part of one door.
 */
export function turnstile(
  elements: Element | Iterable<Element>,
  mode: TurnstileMode,
  { feather = false, stagger = 50, ...options }: TurnstileOptions = {},
): Promise<void> {
  const list = Symbol.iterator in elements ? readingOrder(elements) : [elements];
  const [from, to] = angles[mode];
  const entering = mode.endsWith("-in");
  return Promise.all(
    list.map(async (element, index) => {
      const sign = inlineSign(element);
      const viewport = element.ownerDocument.documentElement.clientWidth;
      const hinge = activeHinges.get(element);
      // A turning item's visible rect already contains the rotation around this hinge.
      const origin =
        hinge?.sign === sign && hinge.viewport === viewport
          ? hinge.origin
          : `${(sign === 1 ? 0 : viewport) - element.getBoundingClientRect().left}px 50%`;
      const delay = feather ? index * stagger : 0;
      const timing = {
        duration: entering ? durations.turnstileIn : durations.turnstileOut,
        easing: entering ? curves.exponentialOut : curves.exponentialIn,
        delay,
        fill: entering ? ("backwards" as const) : ("forwards" as const),
      };
      // Rotation carries the motion; visibility switches only at the edge-on end so the door never fades.
      const playback = groupMotion([
        startMotion(
          element,
          [
            { transformOrigin: origin, transform: `perspective(1000px) rotateY(${from * sign}deg)` },
            { transformOrigin: origin, transform: `perspective(1000px) rotateY(${to * sign}deg)` },
          ],
          timing,
          options,
        ),
        startMotion(
          element,
          entering
            ? [{ opacity: 0 }, { opacity: 1, offset: 0.05 }, { opacity: 1 }]
            : [{ opacity: 1 }, { opacity: 1, offset: 0.95 }, { opacity: 0 }],
          { ...timing, easing: "linear" },
          options,
        ),
      ]);
      activeHinges.set(element, { origin, sign, viewport, playback });
      await playback.finished;
      if (activeHinges.get(element)?.playback === playback) activeHinges.delete(element);
    }),
  ).then(ignoreResult);
}
