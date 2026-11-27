import { animate } from "motion/mini";
import type { Easing } from "motion";

/** Discards the results of a batch of animations (`Promise.all(…).then(ignoreResult)`). */
export function ignoreResult(): void {
  // Intentionally empty: a sequence resolves to void once every animation has settled.
}

/** Whether the user asked the host to reduce motion. */
export function reducedMotion(): boolean {
  return "matchMedia" in globalThis && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface MotionOptions {
  /** Delay before the animation starts, in ms. */
  delay?: number;
  /** Abort to cancel the animation and release its styles. */
  signal?: AbortSignal;
  /** Native pseudo-element to animate, such as a dialog's backdrop or a view-transition snapshot. */
  pseudoElement?: string;
}

export interface MotionPlayback {
  /** True when it reaches its destination, false when canceled or replaced. Always settles. */
  readonly finished: Promise<boolean>;
  /** Cancels this playback and restores the styles it still owns. */
  cancel(): void;
}

/** Treats related tracks as one playback for teardown and completion. */
export function groupMotion(playbacks: readonly MotionPlayback[]): MotionPlayback {
  const completion = playbackResult();
  let pending = playbacks.length;
  if (pending === 0) completion.resolve(true);
  for (const playback of playbacks) {
    void (async () => {
      const finished = await playback.finished;
      pending -= 1;
      if (!finished || pending === 0) completion.resolve(finished);
    })();
  }
  return {
    finished: completion.promise,
    cancel() {
      for (const playback of playbacks) playback.cancel();
    },
  };
}

interface PropertyMotion extends MotionPlayback {
  readonly original: string;
  readonly priority: string;
  readonly running: boolean;
}

const propertiesByElement = new WeakMap<Element, Map<string, PropertyMotion>>();

/** Adapts CSS timings used by Metro's motion primitives to Motion easing definitions. */
export function motionEase(easing = "linear"): Easing {
  if (easing === "ease") return [0.25, 0.1, 0.25, 1];
  if (easing === "ease-in") return "easeIn";
  if (easing === "ease-out") return "easeOut";
  if (easing === "ease-in-out") return "easeInOut";
  if (easing.startsWith("cubic-bezier(")) {
    const [a, b, c, d] = easing.slice(13, -1).split(",").map(Number);
    if (a !== undefined && b !== undefined && c !== undefined && d !== undefined) return [a, b, c, d];
  }
  if (easing.startsWith("linear(")) {
    const stops = easing.slice(7, -1).split(",");
    const points = stops.map((stop, index) => {
      const [value, location] = stop.trim().split(/\s+/u);
      return {
        value: Number(value),
        at: location ? Number(location.replace("%", "")) / 100 : index / (stops.length - 1),
      };
    });
    if (points.length > 1 && points.every(({ value, at }) => Number.isFinite(value) && Number.isFinite(at))) {
      return (progress) => {
        const index = points.findIndex((point) => progress <= point.at);
        const high = points[index] ?? points.at(-1);
        const low = points[index - 1] ?? high;
        if (!low || !high) return progress;
        return high.at === low.at
          ? high.value
          : low.value + (high.value - low.value) * ((progress - low.at) / (high.at - low.at));
      };
    }
  }
  return "linear";
}

function keyframeOffsets(keyframes: Keyframe[]): number[] {
  const offsets = keyframes.map((frame) => frame.offset ?? -1);
  if (offsets.length < 2) return offsets;
  if (offsets[0] === -1) offsets[0] = 0;
  if (offsets.at(-1) === -1) offsets[offsets.length - 1] = 1;
  let previous = 0;
  for (let index = 1; index < offsets.length; index++) {
    const end = offsets[index] ?? -1;
    if (end === -1) continue;
    const start = offsets[previous] ?? 0;
    for (let between = previous + 1; between < index; between++)
      offsets[between] = start + (end - start) * ((between - previous) / (index - previous));
    previous = index;
  }
  return offsets;
}

function playbackResult(): { promise: Promise<boolean>; resolve: (finished: boolean) => void } {
  let resolve: (finished: boolean) => void = ignoreResult;
  const promise = new Promise<boolean>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

/**
 * Starts Motion playback, taking ownership per CSS property. A replacement starts at the visible value
 * and inherits the original inline style, so cleanup of a superseded animation cannot change the new one.
 */
export function startMotion(
  element: Element,
  keyframes: Keyframe[],
  timing: KeyframeAnimationOptions,
  options: MotionOptions = {},
): MotionPlayback {
  if (options.signal?.aborted || !(element instanceof HTMLElement || element instanceof SVGElement)) {
    return { finished: Promise.resolve(false), cancel: ignoreResult };
  }
  const names = new Set(keyframes.flatMap((frame) => Object.keys(frame)));
  for (const key of ["offset", "easing", "composite"]) names.delete(key);
  const duration = typeof timing.duration === "number" ? timing.duration : 300;
  const delay = (timing.delay ?? 0) + (options.delay ?? 0);
  const instant = reducedMotion() || typeof element.animate !== "function" || duration === 0;
  const hold = timing.fill === "forwards" || timing.fill === "both";
  const times = keyframeOffsets(keyframes);
  const owned = propertiesByElement.get(element) ?? new Map<string, PropertyMotion>();
  propertiesByElement.set(element, owned);
  const playbacks: PropertyMotion[] = [];

  for (const name of names) {
    const property = name.startsWith("--") ? name : name.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);
    const pseudo = options.pseudoElement;
    const key = pseudo ? `${pseudo}:${property}` : property;
    const frames = keyframes.flatMap((frame, index) => {
      const value = frame[name];
      return typeof value === "string" || typeof value === "number"
        ? [{ value, time: times[index] ?? 0, ease: frame.easing }]
        : [];
    });
    const last = frames.at(-1);
    if (!last) continue;
    const previous = owned.get(key);
    const current = previous?.running && !instant ? getComputedStyle(element, pseudo).getPropertyValue(property) : null;
    const original = previous?.original ?? (pseudo ? "" : element.style.getPropertyValue(property));
    const priority = previous?.priority ?? (pseudo ? "" : element.style.getPropertyPriority(property));
    previous?.cancel();

    const values = current ? [current, last.value] : frames.map(({ value }) => value);
    const hasSegmentEase = !current && frames.some(({ ease }) => ease !== undefined);
    let animation: ReturnType<typeof animate> | undefined;
    const restore = (): void => {
      if (owned.get(key) !== playback) return;
      if (!pseudo) element.style.setProperty(property, original, priority);
      owned.delete(key);
    };
    const completion = playbackResult();
    let running = !instant;
    const playback: PropertyMotion = {
      get running() { return running; },
      original,
      priority,
      finished: completion.promise,
      cancel() {
        running = false;
        animation?.cancel();
        restore();
        completion.resolve(false);
      },
    };
    owned.set(key, playback);
    playbacks.push(playback);
    if (instant) {
      if (hold && !pseudo) element.style.setProperty(property, String(last.value));
      else restore();
      completion.resolve(true);
      continue;
    }
    try {
      animation = animate(
        element,
        { [name]: values },
        {
          duration: duration / 1000,
          delay: current ? 0 : delay / 1000,
          repeat: Math.max(0, (timing.iterations ?? 1) - 1),
          repeatType: timing.direction === "alternate" ? "reverse" : "loop",
          ...(pseudo ? { pseudoElement: pseudo } : {}),
          ...(!current && frames.length > 1 ? { times: frames.map(({ time }) => time) } : {}),
          ease: hasSegmentEase ? frames.map(({ ease }) => motionEase(ease)) : motionEase(timing.easing),
          onComplete() {
            running = false;
            if (!hold) {
              if (pseudo) animation?.cancel();
              restore();
            }
            completion.resolve(true);
          },
        },
      );
    } catch (error) {
      for (const track of playbacks) track.cancel();
      throw error;
    }
  }
  const cancel = (): void => {
    for (const playback of playbacks) playback.cancel();
    options.signal?.removeEventListener("abort", cancel);
  };
  options.signal?.addEventListener("abort", cancel, { once: true });
  const { finished } = groupMotion(playbacks);
  if (options.signal && !hold) {
    const { signal } = options;
    void (async () => {
      await Promise.all(playbacks.map((playback) => playback.finished));
      signal.removeEventListener("abort", cancel);
    })();
  }
  return { finished, cancel };
}

/** Runs a Motion animation with Metro keyframes and millisecond timings. */
export async function run(
  element: Element,
  keyframes: Keyframe[],
  timing: KeyframeAnimationOptions,
  options: MotionOptions = {},
): Promise<void> {
  await startMotion(element, keyframes, timing, options).finished;
}

/** Cancels Metro-owned playback and removes held end states from an element. */
export function clearMotion(element: Element): void {
  for (const motion of propertiesByElement.get(element)?.values() ?? []) motion.cancel();
}

/** `1` for left-to-right, `-1` for right-to-left, read from the element's computed direction. */
export function inlineSign(element: Element): 1 | -1 {
  return getComputedStyle(element).direction === "rtl" ? -1 : 1;
}

/** Orders elements by reading position (top to bottom, then along the inline axis). */
export function readingOrder(elements: Iterable<Element>): Element[] {
  return Array.from(elements, (element) => ({ element, rect: element.getBoundingClientRect() }))
    .toSorted((a, b) => a.rect.top - b.rect.top || inlineSign(a.element) * (a.rect.left - b.rect.left))
    .map(({ element }) => element);
}
