import { run } from "@nmnmcc/metro-motion";

/**
 * Exact Metro exponential easing as a CSS `linear()` function: `(e^(k·t) − 1) / (e^k − 1)` for ease-in, mirrored
 * for ease-out and joined at the midpoint for ease-in-out. Sampled finely enough to be indistinguishable from the
 * analytic curve.
 */
export function exponentialEasing(exponent: number, mode: "in" | "out" | "in-out", samples = 24): string {
  const easeIn = (t: number): number => (Math.exp(exponent * t) - 1) / (Math.exp(exponent) - 1);
  const curve = (t: number): number => {
    if (mode === "in") return easeIn(t);
    if (mode === "out") return 1 - easeIn(1 - t);
    return t < 0.5 ? easeIn(t * 2) / 2 : 1 - easeIn(2 - t * 2) / 2;
  };
  const points = Array.from({ length: samples + 1 }, (_, index) => {
    const t = index / samples;
    return `${Number(curve(t).toFixed(4))} ${Number((t * 100).toFixed(2))}%`;
  });
  return `linear(${points.join(", ")})`;
}

/** Phone picker page timings (ms) and easings. */
export const pageMotion: {
  readonly tiltIn: number;
  readonly tiltOut: number;
  readonly swivelIn: number;
  readonly swivelOut: number;
  readonly swivelStagger: number;
  readonly expand: number;
} = {
  /** Date and time pages tilt up into view as one surface, and tip away when they close. */
  tiltIn: 200,
  tiltOut: 200,
  /** List pages swivel the title and each visible row in turn. */
  swivelIn: 350,
  swivelOut: 250,
  swivelStagger: 30,
  /** The phone field expands in place. */
  expand: 200,
};

const perspective = "perspective(1000px)";

/** The whole page tilts up from 50° below the screen plane (entrance) or tips away to 90° (exit). */
export function tiltPage(element: Element, direction: "in" | "out", signal?: AbortSignal): Promise<void> {
  const keyframes =
    direction === "in"
      ? [{ transform: `${perspective} rotateX(-50deg)` }, { transform: `${perspective} rotateX(0deg)` }]
      : [{ transform: `${perspective} rotateX(0deg)` }, { transform: `${perspective} rotateX(90deg)` }];
  return run(
    element,
    keyframes,
    {
      duration: direction === "in" ? pageMotion.tiltIn : pageMotion.tiltOut,
      easing: direction === "in" ? "linear" : exponentialEasing(2, "in"),
      fill: direction === "in" ? "backwards" : "forwards",
    },
    signal ? { signal } : {},
  );
}

/**
 * Title and rows swivel in from 45° (entrance) or out to 90° (exit), one after another from the top. Rows wait
 * edge-on (invisible) until their turn to enter.
 */
export function swivelRows(elements: readonly Element[], direction: "in" | "out", signal?: AbortSignal): Promise<void> {
  const options = signal ? { signal } : {};
  return Promise.all(
    elements.map((element, index) => {
      const delay = index * pageMotion.swivelStagger;
      if (direction === "out") {
        return run(
          element,
          [{ transform: `${perspective} rotateX(0deg)` }, { transform: `${perspective} rotateX(90deg)` }],
          {
            duration: pageMotion.swivelOut,
            easing: exponentialEasing(5, "in"),
            delay,
            fill: "forwards",
          },
          options,
        );
      }
      const total = delay + pageMotion.swivelIn;
      const turn = delay / total;
      return run(
        element,
        [
          { offset: 0, transform: `${perspective} rotateX(-90deg)` },
          ...(turn > 0 ? [{ offset: turn, transform: `${perspective} rotateX(-90deg)` }] : []),
          {
            offset: turn,
            transform: `${perspective} rotateX(-45deg)`,
            easing: exponentialEasing(5, "out"),
          },
          { offset: 1, transform: `${perspective} rotateX(0deg)` },
        ],
        { duration: total, easing: "linear" },
        options,
      );
    }),
  ).then(() => undefined);
}
