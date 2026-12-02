import { animateIn, animateOut } from "@ui-sdk/core";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { RefCallback, RefObject } from "react";

import { createMotionController } from "../primitives/controller.js";
import type { MotionPlayback } from "../primitives/run.js";
import { attachTilt } from "../primitives/tilt.js";
import type { TiltOptions } from "../primitives/tilt.js";
import { durations } from "../primitives/timing.js";

/** Enables entrance motion once the component has rendered in its closed state. */
export function useEnterTransition(open: boolean): boolean {
  const [enabled, setEnabled] = useState(!open);
  if (!open && !enabled) setEnabled(true);
  return enabled;
}

/** Runs a visual transition when its value changes and cleans up playback with its element. */
export function useMotionChange<T extends Element, Value>(
  ref: RefObject<T | null>,
  value: Value,
  play: (element: T, value: Value, previous: Value) => MotionPlayback | undefined,
  onFinished?: (value: Value) => void,
): void {
  const previous = useRef(value);
  const owner = useRef<T | null>(null);
  const [controller] = useState(createMotionController);
  useLayoutEffect(() => {
    const element = ref.current;
    if (owner.current !== element) {
      controller.cancel();
      owner.current = element;
    }
    const before = previous.current;
    if (Object.is(before, value)) return;
    previous.current = value;
    if (element) controller.replace(play(element, value, before), () => onFinished?.(value));
  });
  useLayoutEffect(() => () => controller.cancel(), [controller]);
}

/** The same hook as `useMotionChange`, named for open and closed surfaces. */
export const useOpenMotion: typeof useMotionChange = useMotionChange;

/** Keeps a fading element present until its current exit reaches zero opacity. */
export function useFadePresence<T extends HTMLElement>(
  ref: RefObject<T | null>,
  open: boolean,
  duration: number = durations.quick,
): boolean {
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);
  const shown = open || present;
  const previous = useRef(open);
  const hidden = useRef(!open);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !shown) return;
    element.dataset["metroFade"] = "";
    element.style.setProperty("--metro-fade-duration", `${duration}ms`);
    return () => {
      delete element.dataset["metroFade"];
      element.style.removeProperty("--metro-fade-duration");
    };
  }, [duration, ref, shown]);
  useLayoutEffect(() => {
    const element = ref.current;
    const changed = open !== previous.current;
    previous.current = open;
    if (!changed) return;
    if (!element) {
      if (!open) {
        hidden.current = true;
        // oxlint-disable-next-line react/set-state-in-effect -- The host ref is cleared during the DOM commit.
        setPresent(false);
      }
      return;
    }
    if (open) {
      const entering = hidden.current;
      hidden.current = false;
      if (entering) return animateIn(element);
      return;
    }
    return animateOut(element, () => {
      hidden.current = true;
      setPresent(false);
    });
  }, [open, ref]);
  return shown;
}

/**
 * Applies the Metro tilt effect to an element: `<div ref={useTilt()} />`. Re-attaches when options change. Reduced
 * motion keeps the element in place.
 */
export function useTilt<T extends HTMLElement>({
  disabled = false,
  maxAngle = 0.3,
  maxDepression = 25,
  returnDuration = 333,
}: TiltOptions & { disabled?: boolean } = {}): RefCallback<T> {
  return useCallback(
    (element: T | null) =>
      element && !disabled ? attachTilt(element, { maxAngle, maxDepression, returnDuration }) : undefined,
    [disabled, maxAngle, maxDepression, returnDuration],
  );
}
