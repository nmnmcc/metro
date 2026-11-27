import { useEvent } from "@nmnmcc/metro-core";
import { useLayoutEffect, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { capturePointer } from "../field/pointer.js";

export interface PressRepeatOptions {
  /** Called on press, then repeatedly while the press lasts. `count` is 1 for the press, then 2, 3, … */
  onRepeat: (count: number) => void;
  /** Time in ms between the press and the first repeat. Defaults to 250. */
  delay?: number;
  /** Time in ms between repeats. Defaults to 250. */
  interval?: number;
  disabled?: boolean;
}

/** Event handlers and state to spread on a `<button>` (they replace its click handling). */
export interface PressRepeat {
  pressed: boolean;
  handlers: {
    onPointerDown: (event: PointerEvent<HTMLElement>) => void;
    onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    onPointerUp: (event: PointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
    onLostPointerCapture: (event: PointerEvent<HTMLElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
    onKeyUp: (event: KeyboardEvent<HTMLElement>) => void;
    onBlur: (event: FocusEvent<HTMLElement>) => void;
    onClick: (event: MouseEvent<HTMLElement>) => void;
  };
}

type ActivationKey = " " | "Enter";
type Input = { source: "pointer"; id: number } | { source: "keyboard"; key: ActivationKey };

interface Hold {
  input: Input;
  count: number;
  inside: boolean;
  timer?: ReturnType<typeof setTimeout>;
  removeBlurListener: () => void;
}

/** Space and Enter press a button. */
function isActivation(key: string): key is ActivationKey {
  return key === " " || key === "Enter";
}

function unavailable(target: HTMLElement): boolean {
  return !target.isConnected || target.matches(':disabled, [aria-disabled="true"]');
}

/**
 * Press-and-repeat behavior for any button (a stepper, a scroll arrow, an app bar button): `onRepeat` runs as soon
 * as the button is pressed, then every `interval` ms after `delay` ms while the pointer stays down on it or Space
 * or Enter is held. Moving the pointer off the button pauses the repeats until it comes back. A click without a
 * press behind it (assistive technology, `element.click()`) counts as one press.
 */
export function usePressRepeat({
  onRepeat,
  delay = 250,
  interval = 250,
  disabled = false,
}: PressRepeatOptions): PressRepeat {
  const hold = useRef<Hold | null>(null);
  const [pressed, setPressed] = useState(false);
  const repeat = useEvent(onRepeat);

  const cancel = useEvent((): void => {
    const current = hold.current;
    if (!current) return;
    hold.current = null;
    clearTimeout(current.timer);
    current.removeBlurListener();
  });
  const stop = (): void => {
    cancel();
    setPressed(false);
  };
  const start = (input: Input, target: HTMLElement): void => {
    const view = target.ownerDocument.defaultView;
    const current: Hold = {
      input,
      count: 0,
      inside: true,
      removeBlurListener: () => view?.removeEventListener("blur", stop),
    };
    hold.current = current;
    view?.addEventListener("blur", stop);
    setPressed(true);
    const tick = (wait: number): void => {
      if (hold.current !== current) return;
      if (unavailable(target)) {
        stop();
        return;
      }
      // Schedule before the callback, which can synchronously disable or remove the button.
      current.timer = setTimeout(() => tick(interval), wait);
      if (current.inside) repeat(++current.count);
    };
    tick(delay);
  };

  useLayoutEffect(() => (disabled ? undefined : cancel), [cancel, disabled]);
  // Disabling the button ends a press in progress (state adjusted during render; the timer stops in the effect).
  const [wasDisabled, setWasDisabled] = useState(disabled);
  if (wasDisabled !== disabled) {
    setWasDisabled(disabled);
    if (disabled) setPressed(false);
  }
  const stopPointer = (event: PointerEvent<HTMLElement>): void => {
    const input = hold.current?.input;
    if (input?.source === "pointer" && input.id === event.pointerId) stop();
  };

  return {
    pressed: pressed && !disabled,
    handlers: {
      onPointerDown: (event) => {
        if (disabled || event.defaultPrevented || hold.current || event.button !== 0 || !event.isPrimary) return;
        if (unavailable(event.currentTarget)) return;
        // Capture so a release anywhere ends the press; `onPointerMove` tracks whether it is still on the button.
        capturePointer(event.currentTarget, event.pointerId);
        start({ source: "pointer", id: event.pointerId }, event.currentTarget);
      },
      onPointerMove: (event) => {
        const current = hold.current;
        if (current?.input.source !== "pointer" || current.input.id !== event.pointerId) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const inside =
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom;
        if (inside === current.inside) return;
        current.inside = inside;
        setPressed(inside);
      },
      onPointerUp: stopPointer,
      onPointerCancel: stopPointer,
      onLostPointerCapture: stopPointer,
      onKeyDown: (event) => {
        const { key } = event;
        if (disabled || event.defaultPrevented || !isActivation(key) || unavailable(event.currentTarget)) return;
        // Suppress the native click; repeats come from the timer, not from keyboard auto-repeat.
        event.preventDefault();
        if (!event.repeat && !hold.current) start({ source: "keyboard", key }, event.currentTarget);
      },
      onKeyUp: (event) => {
        const input = hold.current?.input;
        if (input?.source !== "keyboard" || input.key !== event.key) return;
        event.preventDefault();
        stop();
      },
      onBlur: () => {
        if (hold.current) stop();
      },
      onClick: (event) => {
        if (disabled || event.defaultPrevented || hold.current || event.detail !== 0) return;
        if (unavailable(event.currentTarget)) return;
        repeat(1);
      },
    },
  };
}
