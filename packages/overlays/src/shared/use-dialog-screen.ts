import { useLayoutEffect } from "react";

import { providerOf, screenRect } from "./dom.js";

/** Tracks the app window from the request to open until the native modal leaves the top layer. */
export function useDialogScreen(dialog: HTMLDialogElement | null, enabled: boolean, openRequested: boolean): void {
  useLayoutEffect(() => {
    if (!dialog || !enabled || (!openRequested && !dialog.open)) return;
    const view = dialog.ownerDocument.defaultView;
    const provider = providerOf(dialog);
    const update = (): void => {
      const { left, top, width, height } = screenRect(provider);
      dialog.style.setProperty("--metro-screen-left", `${left}px`);
      dialog.style.setProperty("--metro-screen-top", `${top}px`);
      dialog.style.setProperty("--metro-screen-width", `${width}px`);
      dialog.style.setProperty("--metro-screen-height", `${height}px`);
    };

    update();
    const observer = new ResizeObserver(update);
    const listeners = new AbortController();
    const disconnect = (): void => {
      observer.disconnect();
      listeners.abort();
    };
    const { signal } = listeners;
    if (provider) observer.observe(provider, { box: "border-box" });
    view?.addEventListener("resize", update, { signal });
    view?.addEventListener("scroll", update, { capture: true, passive: true, signal });
    dialog.addEventListener(
      "close",
      () => {
        if (!dialog.open) disconnect();
      },
      { signal },
    );
    return disconnect;
  }, [dialog, enabled, openRequested]);
}
