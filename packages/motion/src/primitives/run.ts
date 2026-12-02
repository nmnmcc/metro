/** Discards the results of a batch of animations (`Promise.all(…).then(ignoreResult)`). */
export function ignoreResult(): void {
  // Intentionally empty: a sequence resolves to void once every animation has settled.
}

/** Whether the user asked the host to reduce motion. */
export function reducedMotion(): boolean {
  return motionPreference()?.matches ?? false;
}

/** The reduced-motion media query for `view`, or for the global window. `undefined` outside a browser. */
export function motionPreference(view: Window | null = null): MediaQueryList | undefined {
  const query = "(prefers-reduced-motion: reduce)";
  if (view) return view.matchMedia(query);
  return "matchMedia" in globalThis ? matchMedia(query) : undefined;
}

/** Options shared by every Metro motion. */
export interface MotionOptions {
  /** Delay before the animation starts, in ms. */
  delay?: number;
  /** Abort to cancel the animation and release its styles. */
  signal?: AbortSignal;
  /** Native pseudo-element to animate, such as a dialog's backdrop or a view-transition snapshot. */
  pseudoElement?: string;
}

/** A running motion that can be awaited or canceled. */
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
  const observe = async (playback: MotionPlayback): Promise<void> => {
    const finished = await playback.finished;
    pending -= 1;
    if (!finished || pending === 0) completion.resolve(finished);
  };
  for (const playback of playbacks) void observe(playback);
  return {
    finished: completion.promise,
    cancel() {
      for (const playback of playbacks) playback.cancel();
    },
  };
}

interface PropertyMotion extends MotionPlayback {
  readonly animation: Animation | undefined;
  readonly holds: boolean;
}

const propertiesByElement = new WeakMap<Element, Map<string, PropertyMotion>>();

function keyframeOffsets(keyframes: Keyframe[]): number[] {
  const offsets = keyframes.map((frame) => frame.offset ?? -1);
  if (offsets.length < 2) return [offsets[0] === -1 ? 1 : (offsets[0] ?? 1)];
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

/** A promise for a playback result and the function that settles it. */
export function playbackResult(): { promise: Promise<boolean>; resolve: (finished: boolean) => void } {
  let resolve: (finished: boolean) => void = ignoreResult;
  const promise = new Promise<boolean>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

/**
 * Starts browser playback, taking ownership per CSS property. A replacement starts at the visible value
 * and inherits the original inline style, so cleanup of a superseded animation cannot change the new one.
 */
export function startMotion(
  element: Element,
  keyframes: Keyframe[],
  timing: KeyframeAnimationOptions,
  options: MotionOptions = {},
): MotionPlayback {
  if (options.signal?.aborted || !hasInlineStyle(element)) {
    return { finished: Promise.resolve(false), cancel: ignoreResult };
  }
  const names = new Set(keyframes.flatMap((frame) => Object.keys(frame)));
  for (const key of ["offset", "easing", "composite"]) names.delete(key);
  const duration = typeof timing.duration === "number" ? timing.duration : 300;
  const delay = (timing.delay ?? 0) + (options.delay ?? 0);
  const view = element.ownerDocument.defaultView;
  const preference = motionPreference(view);
  const instant = (preference?.matches ?? false) || typeof element.animate !== "function" || duration === 0;
  const hold = timing.fill === "forwards" || timing.fill === "both";
  const pseudo = options.pseudoElement ?? timing.pseudoElement ?? undefined;
  const times = keyframeOffsets(keyframes);
  const owned = propertiesByElement.get(element) ?? new Map<string, PropertyMotion>();
  propertiesByElement.set(element, owned);
  const playbacks: PropertyMotion[] = [];
  const active = new Set<PropertyMotion>();
  const cancel = (): void => {
    for (const playback of active) playback.cancel();
  };

  for (const name of names) {
    const property = name.startsWith("--") ? name : name.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);
    const key = pseudo ? `${pseudo}:${property}` : property;
    const frames = keyframes.flatMap((frame, index) => {
      const value = frame[name];
      return typeof value === "string" || typeof value === "number"
        ? [{ value, time: times[index] ?? 0, ease: frame.easing, composite: frame.composite }]
        : [];
    });
    const last = frames.at(-1);
    if (!last) continue;
    const previous = owned.get(key);
    const activeAnimation = previous?.animation;
    const visible = activeAnimation
      ? activeAnimation.pending ||
        (activeAnimation.playState !== "idle" && (activeAnimation.playState !== "finished" || previous.holds))
      : previous?.holds;
    const current = !instant && visible ? computedStyle(element, pseudo).getPropertyValue(property) : "";
    previous?.cancel();

    let animation: Animation | undefined;
    let applied: string | undefined;
    const writesStyle = instant && hold && !pseudo;
    const original = writesStyle ? element.style.getPropertyValue(property) : "";
    const priority = writesStyle ? element.style.getPropertyPriority(property) : "";
    const restore = (): void => {
      if (owned.get(key) !== playback) return;
      if (
        applied !== undefined &&
        element.style.getPropertyValue(property) === applied &&
        element.style.getPropertyPriority(property) === ""
      )
        element.style.setProperty(property, original, priority);
      owned.delete(key);
      active.delete(playback);
      if (active.size === 0) options.signal?.removeEventListener("abort", cancel);
    };
    const completion = playbackResult();
    const playback: PropertyMotion = {
      get animation() {
        return animation;
      },
      holds: hold,
      finished: completion.promise,
      cancel() {
        animation?.cancel();
        restore();
        completion.resolve(false);
      },
    };
    owned.set(key, playback);
    active.add(playback);
    playbacks.push(playback);
    if (instant) {
      if (writesStyle) {
        element.style.setProperty(property, String(last.value));
        applied = element.style.getPropertyValue(property);
      } else restore();
      completion.resolve(true);
      continue;
    }
    const track: Keyframe[] = current
      ? [
          { [name]: current, composite: "replace" },
          { [name]: last.value, composite: last.composite ?? "auto" },
        ]
      : frames.map(({ value, time, ease, composite }) => ({
          [name]: value,
          offset: time,
          easing: ease ?? "linear",
          composite: composite ?? "auto",
        }));
    const settle = async (native: Animation): Promise<void> => {
      try {
        await native.finished;
      } catch {
        restore();
        completion.resolve(false);
        return;
      }
      if (!hold) restore();
      completion.resolve(true);
    };
    try {
      animation = element.animate(track, {
        ...timing,
        duration,
        delay: current ? 0 : delay,
        ...(pseudo ? { pseudoElement: pseudo } : {}),
      });
      void settle(animation);
    } catch (error) {
      for (const started of playbacks) started.cancel();
      throw error;
    }
  }
  if (active.size > 0) options.signal?.addEventListener("abort", cancel, { once: true });
  const { finished } = groupMotion(playbacks);
  if (!instant && preference) {
    const reduce = (event: MediaQueryListEvent): void => {
      if (!event.matches) return;
      for (const playback of playbacks) {
        const native = playback.animation;
        if (!native?.effect || native.playState === "idle" || native.playState === "finished") continue;
        if (native.playbackRate > 0 && Number.isFinite(native.effect.getComputedTiming().endTime)) native.finish();
        else playback.cancel();
      }
    };
    preference.addEventListener("change", reduce);
    void (async () => {
      await Promise.all(playbacks.map((playback) => playback.finished));
      preference.removeEventListener("change", reduce);
    })();
  }
  return { finished, cancel };
}

function hasInlineStyle(element: Element): element is Element & ElementCSSInlineStyle {
  return "style" in element;
}

function computedStyle(element: Element, pseudo?: string): CSSStyleDeclaration {
  return element.ownerDocument.defaultView?.getComputedStyle(element, pseudo) ?? getComputedStyle(element, pseudo);
}

/** Runs a browser animation with Metro keyframes and millisecond timings. */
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
  return computedStyle(element).direction === "rtl" ? -1 : 1;
}

/** Orders elements top to bottom and then along their container's inline axis. */
export function readingOrder(elements: Iterable<Element>): Element[] {
  const positioned = Array.from(elements, (element) => ({ element, rect: element.getBoundingClientRect() }));
  const first = positioned[0];
  if (!first) return [];
  let container = first.element;
  for (const { element } of positioned) {
    while (container.parentElement && !container.contains(element)) container = container.parentElement;
  }
  const sign = inlineSign(container);
  return positioned
    .toSorted(
      (a, b) => a.rect.top - b.rect.top || (sign === 1 ? a.rect.left - b.rect.left : b.rect.right - a.rect.right),
    )
    .map(({ element }) => element);
}
