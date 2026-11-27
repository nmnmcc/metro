/**
 * The indeterminate progress bar's "running dots": five dots, 167 ms apart, each rushing in to a third of the bar
 * in 1 s, drifting with the group for 1 s, then rushing to two thirds in 1 s and vanishing, while the whole group
 * slides along the bar. One loop takes 3.917 s.
 */

/** Length of one loop in ms. */
export const loopMs = 3917;
/** Delay between dots in s. */
const stagger = [0, 0.167, 0.333, 0.5, 0.667] as const;
/** Ease in and out for the rush in and the rush out. */
const rush = "cubic-bezier(0.4, 0, 0.6, 1)";
const loop = loopMs / 1000;

/** Dot diameter and gap in px for a bar `width` px wide: 4/4 up to 180, 5/7 up to 280, 6/9 beyond. */
export function dotMetrics(width: number): { diameter: number; gap: number } {
  if (width <= 180) return { diameter: 4, gap: 4 };
  if (width <= 280) return { diameter: 5, gap: 7 };
  return { diameter: 6, gap: 9 };
}

export interface RunningDotsTimeline {
  timing: KeyframeAnimationOptions;
  /** The whole row of dots. */
  group: Keyframe[];
  /** Per dot: a short lead-in and lead-out offset (px). */
  slots: Keyframe[][];
  /** Per dot: the rush in, the drift and the rush out, with the dot's visibility. */
  dots: Keyframe[][];
}

const px = (value: number): string => `${Number(value.toFixed(3))}px`;

/** A time in the loop (s) as a keyframe offset. */
const at = (seconds: number): number => Math.min(1, seconds / loop);

/** Keyframes of one dot that starts `delay` s into the loop, travelling `well` then `end` px (times `sign`). */
function dotFrames(delay: number, well: number, end: number, x: (value: number) => string): Keyframe[] {
  const visible: Keyframe[] = [
    { offset: at(delay), translate: x(0), opacity: 1, easing: rush },
    { offset: at(1 + delay), translate: x(well), opacity: 1 },
    { offset: at(2 + delay), translate: x(well), opacity: 1, easing: rush },
    { offset: at(3 + delay), translate: x(end), opacity: 1 },
    { offset: at(3 + delay), translate: x(end), opacity: 0 },
    { offset: 1, translate: x(end), opacity: 0 },
  ];
  if (delay === 0) return visible;
  // Hidden until its start time.
  return [{ offset: 0, translate: x(0), opacity: 0 }, { offset: at(delay), translate: x(0), opacity: 0 }, ...visible];
}

/** Keyframes for a bar `width` px wide; `sign` is 1 for left-to-right and -1 for right-to-left. */
export function runningDotsTimeline(width: number, sign: 1 | -1): RunningDotsTimeline {
  const { diameter, gap } = dotMetrics(width);
  const x = (value: number): string => `${px(sign * value)} 0`;
  const well = width / 3;
  const end = (width * 2) / 3;
  return {
    timing: { duration: loopMs, iterations: Number.POSITIVE_INFINITY },
    group: [
      { offset: 0, translate: x(-(5 * diameter + 4 * gap)) },
      { offset: 1, translate: x(well) },
    ],
    slots: stagger.map((delay) => [
      { offset: 0, translate: x(-50) },
      { offset: at(0.5 + delay), translate: x(0) },
      { offset: at(2 + delay), translate: x(0) },
      { offset: at(3 + delay), translate: x(100) },
      { offset: 1, translate: x(100) },
    ]),
    dots: stagger.map((delay) => dotFrames(delay, well, end, x)),
  };
}
