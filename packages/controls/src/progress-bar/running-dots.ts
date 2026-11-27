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

export interface RunningDotsTimeline {
  timing: KeyframeAnimationOptions;
  /** The whole row of dots. */
  group: Keyframe[];
  /** Per dot: a short lead-in and lead-out offset (px). */
  slots: Keyframe[][];
  /** Per dot: the rush in, the drift and the rush out, with the dot's visibility. */
  dots: Keyframe[][];
}

const offset = (length: string): string => `calc(var(--metro-progress-direction) * ${length})`;
const well = offset("(100cqi / 3)");
const end = offset("(200cqi / 3)");

/** A time in the loop (s) as a keyframe offset. */
const at = (seconds: number): number => Math.min(1, seconds / loop);

/** Keyframes of one dot that starts `delay` s into the loop and travels to a third and then two thirds of the bar. */
function dotFrames(delay: number): Keyframe[] {
  const visible: Keyframe[] = [
    { offset: at(delay), translate: "0px", opacity: 1, easing: rush },
    { offset: at(1 + delay), translate: well, opacity: 1 },
    { offset: at(2 + delay), translate: well, opacity: 1, easing: rush },
    { offset: at(3 + delay), translate: end, opacity: 1 },
    { offset: at(3 + delay), translate: end, opacity: 0 },
    { offset: 1, translate: end, opacity: 0 },
  ];
  if (delay === 0) return visible;
  // Hidden until its start time.
  return [{ offset: 0, translate: "0px", opacity: 0 }, { offset: at(delay), translate: "0px", opacity: 0 }, ...visible];
}

/** CSS resolves the distance and reading direction without restarting the loop when the layout changes. */
export function runningDotsTimeline(): RunningDotsTimeline {
  return {
    timing: { duration: loopMs, iterations: Number.POSITIVE_INFINITY },
    group: [
      { offset: 0, translate: offset("-100%") },
      { offset: 1, translate: well },
    ],
    slots: stagger.map((delay) => [
      { offset: 0, translate: offset("-50px") },
      { offset: at(0.5 + delay), translate: "0px" },
      { offset: at(2 + delay), translate: "0px" },
      { offset: at(3 + delay), translate: offset("100px") },
      { offset: 1, translate: offset("100px") },
    ]),
    dots: stagger.map(dotFrames),
  };
}
