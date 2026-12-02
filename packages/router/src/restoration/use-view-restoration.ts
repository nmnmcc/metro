import { focusViewTarget, readView, restoreView, savedView } from "@nmnmcc/metro-core";
import type { ViewSnapshot } from "@nmnmcc/metro-core";
import { useRouter } from "@tanstack/react-router";
import type { ParsedLocation } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import type { RefObject } from "react";

import { clearContinuum, continuumSession, landContinuumHeading } from "../continuum/continuum.js";

const storageKey = (key: string): string => `metro-view:${key}`;

type RestorableLocation = Pick<ParsedLocation, "hash" | "state" | "maskedLocation">;

function entryKey(location: RestorableLocation | undefined): string | undefined {
  const state = (location?.maskedLocation ?? location)?.state;
  return state?.["__TSR_key"] ?? state?.key;
}

function persist(key: string, snapshot: ViewSnapshot): void {
  try {
    sessionStorage.setItem(storageKey(key), JSON.stringify(snapshot));
  } catch {
    // Storage can be full or blocked; the in-memory snapshot still restores this session.
  }
}

function enableManualRestoration(history: History): () => void {
  const previous = history.scrollRestoration;
  history.scrollRestoration = "manual";
  return () => {
    history.scrollRestoration = previous;
  };
}

/**
 * On return to a history entry, restore its scroll position on both axes, content anchor, and focus. On a new
 * page, focus the heading so screen readers announce the page. Store the saved views in `sessionStorage` so they
 * last through reload.
 */
export function useViewRestoration(viewRef: RefObject<HTMLElement | null>): void {
  const router = useRouter();
  const snapshots = useRef(new Map<string, ViewSnapshot>());

  useEffect(() => {
    const win = viewRef.current?.ownerDocument.defaultView ?? window;
    const resetRestoration = enableManualRestoration(win.history);

    const capture = (location: RestorableLocation | undefined): void => {
      const key = entryKey(location);
      const view = viewRef.current;
      if (!key || !view) return;
      const snapshot = readView(view);
      snapshots.current.set(key, snapshot);
      persist(key, snapshot);
    };

    const restore = (location: RestorableLocation, pathChanged = false, hashChanged = false): void => {
      const view = viewRef.current;
      const key = entryKey(location);
      if (!view) return;
      const snapshot = key ? (snapshots.current.get(key) ?? savedView(storageKey(key))) : undefined;
      if (snapshot) {
        restoreView(view, snapshot);
        return;
      }
      if (!pathChanged && !hashChanged) return;
      const { ownerDocument } = view;
      const { state } = location.maskedLocation ?? location;
      // TanStack Router has already scrolled to the fragment by the time this listener runs.
      const fragment =
        location.hash && state["__hashScrollIntoViewOptions"] !== false
          ? ownerDocument.getElementById(location.hash)
          : null;
      if (fragment && view.contains(fragment) && focusViewTarget(fragment)) return;
      if (!pathChanged) return;
      for (const heading of view.querySelectorAll<HTMLElement>("[data-metro-page-heading]")) {
        if (focusViewTarget(heading)) break;
      }
    };

    const unsubscribeBefore = router.subscribe("onBeforeNavigate", ({ fromLocation, toLocation, pathChanged }) => {
      if (pathChanged || entryKey(fromLocation) !== entryKey(toLocation)) capture(fromLocation);
      if (!pathChanged) return;
      const doc = viewRef.current?.ownerDocument;
      // A navigation that was not started by a continuum link must not morph headings.
      if (doc && !doc.querySelector("[data-metro-continuum-source]")) clearContinuum(doc);
    });
    const unsubscribeRendered = router.subscribe(
      "onRendered",
      ({ fromLocation, toLocation, pathChanged, hashChanged }) => {
        if (!pathChanged && !hashChanged && entryKey(fromLocation) === entryKey(toLocation)) return;
        // The router reports path and hash changes on the first render, before there is a page to leave.
        const navigated = fromLocation !== undefined;
        restore(toLocation, navigated && pathChanged, navigated && hashChanged);
        const view = viewRef.current;
        if (!view) return;
        const doc = view.ownerDocument;
        const source = continuumSession(doc);
        if (source !== undefined) {
          const transition = doc.activeViewTransition;
          if (pathChanged && transition) {
            landContinuumHeading(view);
            const clear = (): void => {
              if (continuumSession(doc) === source) clearContinuum(doc);
            };
            void transition.finished.then(clear, clear);
          } else clearContinuum(doc);
        }
      },
    );
    const onPageHide = (): void => capture(router.state.resolvedLocation ?? router.state.location);
    win.addEventListener("pagehide", onPageHide);
    restore(router.state.resolvedLocation ?? router.state.location);

    return () => {
      unsubscribeBefore();
      unsubscribeRendered();
      win.removeEventListener("pagehide", onPageHide);
      resetRestoration();
    };
  }, [router, viewRef]);
}
