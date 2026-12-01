import { useEvent } from "@nmnmcc/metro";
import { useEffect, useRef } from "react";

const apple = (): boolean => /mac|iphone|ipad|ipod/iu.test(navigator.platform);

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
  const handlers = useRef(shortcuts);
  useEffect(() => {
    handlers.current = shortcuts;
  });
  const startAlone = useRef(false);

  const keydown = useEvent((event: KeyboardEvent, inFrame: boolean) => {
    const { onStart, onApps, onSwitcher } = handlers.current;
    if (event.key === "Meta" || event.key === "OS") {
      startAlone.current = !apple();
      return;
    }
    startAlone.current = false;
    if (event.key === "Escape" && event.ctrlKey && !event.altKey) {
      event.preventDefault();
      onStart();
    } else if (event.key === "Tab" && ((event.ctrlKey && event.altKey) || (event.metaKey && !apple()))) {
      event.preventDefault();
      onSwitcher();
    } else if (event.key === "Tab" && event.ctrlKey && !inFrame) {
      event.preventDefault();
      onApps();
    }
  });
  const keyup = useEvent((event: KeyboardEvent) => {
    if ((event.key === "Meta" || event.key === "OS") && startAlone.current) {
      startAlone.current = false;
      handlers.current.onStart();
    }
  });

  useEffect(() => {
    const down = (event: KeyboardEvent): void => keydown(event, false);
    const blur = (): void => {
      startAlone.current = false;
    };
    addEventListener("keydown", down);
    addEventListener("keyup", keyup);
    addEventListener("blur", blur);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", keyup);
      removeEventListener("blur", blur);
    };
  }, [keydown, keyup]);

  return useEvent((frame: HTMLIFrameElement) => {
    try {
      const view = frame.contentWindow;
      if (!view?.document) return;
      view.addEventListener("keydown", (event) => keydown(event, true), true);
      view.addEventListener("keyup", keyup, true);
    } catch {
      // Cross-origin (the dev servers): the frame keeps its keys.
    }
  });
}
