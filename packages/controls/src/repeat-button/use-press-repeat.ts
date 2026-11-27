import { useEvent } from "@nmnmcc/metro-core";
import { useEffect, useRef, useState } from "react";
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

/** Space and Enter press a button. */
function isActivation(event: KeyboardEvent<HTMLElement>): boolean {
  return event.key === " " || event.key === "Enter";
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
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hold = useRef<{ source: "pointer" | "keyboard"; count: number; inside: boolean; pointer: number } | null>(null);
  const [pressed, setPressed] = useState(false);
  const repeat = useEvent(onRepeat);

  const fire = useEvent((): void => {
    const current = hold.current;
    if (!current) return;
    if (!current.inside) return;
    current.count += 1;
    repeat(current.count);
  });
  const stop = (): void => {
    clearTimeout(timer.current);
    hold.current = null;
    setPressed(false);
  };
  const start = (source: "pointer" | "keyboard", pointer = -1): void => {
    clearTimeout(timer.current);
    hold.current = { source, count: 0, inside: true, pointer };
    setPressed(true);
    fire();
    const tick = (): void => {
      fire();
      timer.current = setTimeout(tick, interval);
    };
    timer.current = setTimeout(tick, delay);
  };

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      hold.current = null;
    },
    [],
  );
  // Disabling the button ends a press in progress (state adjusted during render; the timer stops in the effect).
  const [wasDisabled, setWasDisabled] = useState(disabled);
  if (wasDisabled !== disabled) {
    setWasDisabled(disabled);
    if (disabled) setPressed(false);
  }
  useEffect(() => {
    if (!disabled) return;
    clearTimeout(timer.current);
    hold.current = null;
  }, [disabled]);

  return {
    pressed: pressed && !disabled,
    handlers: {
      onPointerDown: (event) => {
        if (disabled || event.button !== 0 || !event.isPrimary) return;
        // Capture so a release anywhere ends the press; `onPointerMove` tracks whether it is still on the button.
        capturePointer(event.currentTarget, event.pointerId);
        start("pointer", event.pointerId);
      },
      onPointerMove: (event) => {
        const current = hold.current;
        if (!current || current.pointer !== event.pointerId) return;
        const rect = event.currentTarget.getBoundingClientRect();
        current.inside =
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom;
      },
      onPointerUp: () => {
        if (hold.current?.source === "pointer") stop();
      },
      onPointerCancel: () => {
        if (hold.current?.source === "pointer") stop();
      },
      onLostPointerCapture: () => {
        if (hold.current?.source === "pointer") stop();
      },
      onKeyDown: (event) => {
        if (disabled || !isActivation(event)) return;
        // Suppress the native click; repeats come from the timer, not from keyboard auto-repeat.
        event.preventDefault();
        if (!event.repeat && hold.current?.source !== "keyboard") start("keyboard");
      },
      onKeyUp: (event) => {
        if (!isActivation(event)) return;
        event.preventDefault();
        if (hold.current?.source === "keyboard") stop();
      },
      onBlur: () => {
        if (hold.current) stop();
      },
      onClick: (event) => {
        if (disabled || hold.current || event.detail !== 0) return;
        repeat(1);
      },
    },
  };
}
