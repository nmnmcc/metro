import { useEvent } from "@nmnmcc/metro";
import { useEffect, useRef } from "react";

const apple = (): boolean => /mac|iphone|ipad|ipod/iu.test(navigator.platform);
const startKey = (event: KeyboardEvent): boolean => event.key === "Meta" || event.key === "OS";

export interface Shortcuts {
  /** The Start key (Win alone, or Ctrl+Esc everywhere). */
  readonly onStart: () => void;
  /** Ctrl+Tab on Start: the Apps view. */
  readonly onApps: () => void;
  /** Ctrl+Alt+Tab or Win+Tab: the switcher. */
  readonly onSwitcher: () => void;
}

/**
 * Start's keys, read from this page and from every same-origin app frame (apps in a cross-origin frame keep their
 * keys, so the hot corner is the way back there). Returns the function that hooks a frame once it loads.
 */
export function useShortcuts(shortcuts: Shortcuts): (frame: HTMLIFrameElement) => void {
  const pressedStart = useRef<string | null>(null);
  const frameListeners = useRef(new Map<HTMLIFrameElement, AbortController>());

  const keydown = useEvent((event: KeyboardEvent, inFrame: boolean) => {
    const { key, ctrlKey, altKey, metaKey, shiftKey, repeat, defaultPrevented, isComposing } = event;
    if (!defaultPrevented && !isComposing && startKey(event) && repeat) return;
    const alreadyPressed = pressedStart.current !== null;
    pressedStart.current = null;
    if (defaultPrevented || isComposing || shiftKey) return;

    if (startKey(event)) {
      if (!alreadyPressed && !ctrlKey && !altKey && !apple()) pressedStart.current = event.code;
      return;
    }

    let action: (() => void) | undefined;
    if (key === "Escape" && ctrlKey && !altKey && !metaKey) {
      action = shortcuts.onStart;
    } else if (key === "Tab") {
      if ((ctrlKey && altKey && !metaKey) || (metaKey && !ctrlKey && !altKey && !apple())) {
        action = shortcuts.onSwitcher;
      } else if (ctrlKey && !altKey && !metaKey && !inFrame) {
        action = shortcuts.onApps;
      }
    }
    if (!action) return;
    event.preventDefault();
    if (!repeat) action();
  });
  const keyup = useEvent((event: KeyboardEvent) => {
    if (!startKey(event)) return;
    const match = pressedStart.current === event.code;
    pressedStart.current = null;
    if (match && !event.defaultPrevented && !event.isComposing) shortcuts.onStart();
  });
  const blur = useEvent(() => {
    pressedStart.current = null;
  });

  useEffect(() => {
    const down = (event: KeyboardEvent): void => keydown(event, false);
    addEventListener("keydown", down);
    addEventListener("keyup", keyup);
    addEventListener("blur", blur);
    const listeners = frameListeners.current;
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", keyup);
      removeEventListener("blur", blur);
      for (const controller of listeners.values()) controller.abort();
      listeners.clear();
    };
  }, [blur, keydown, keyup]);

  return useEvent((frame: HTMLIFrameElement) => {
    const listeners = frameListeners.current;
    listeners.get(frame)?.abort();
    listeners.delete(frame);
    try {
      const view = frame.contentWindow;
      if (!view?.document) return;
      const controller = new AbortController();
      const { signal } = controller;
      view.addEventListener("keydown", (event) => keydown(event, true), { signal });
      view.addEventListener("keyup", keyup, { signal });
      view.addEventListener("blur", blur, { signal });
      listeners.set(frame, controller);
    } catch {
      // Cross-origin (the dev servers): the frame keeps its keys.
    }
  });
}
