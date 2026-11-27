import { readView, restoreView, savedView } from "@nmnmcc/metro-core";
import type { ViewSnapshot } from "@nmnmcc/metro-core";
import { useRouter } from "@tanstack/react-router";
import type { ParsedLocation } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { clearContinuum, continuumSession } from "../continuum/continuum.js";

const storageKey = (key: string): string => `metro-view:${key}`;

type RestorableLocation = Pick<ParsedLocation, "hash" | "state">;

const entryKey = (location: RestorableLocation | undefined): string | undefined => location?.state["__TSR_key"];

function persist(key: string, snapshot: ViewSnapshot): void {
  try {
    sessionStorage.setItem(storageKey(key), JSON.stringify(snapshot));
  } catch {
    // Storage can be full or blocked; the in-memory snapshot still restores this session.
  }
}

/**
 * Restores each history entry's view when the user returns to it: scroll position (both axes of a panning hub),
 * the content anchor, and focus (METRO.md §4). New pages move focus to their heading so screen readers announce
 * the page (METRO.md §10). Snapshots survive reloads through `sessionStorage`.
 */
export function useViewRestoration(viewRef: RefObject<HTMLElement | null>): void {
  const router = useRouter();
  const snapshots = useRef(new Map<string, ViewSnapshot>());

  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";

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
      if (!view || !key) return;
      const snapshot = snapshots.current.get(key) ?? savedView(storageKey(key));
      if (snapshot) {
        restoreView(view, snapshot);
        return;
      }
      if (!pathChanged && !hashChanged) return;
      const { ownerDocument } = view;
      // TanStack Router has already scrolled to the fragment by the time this listener runs.
      const fragment =
        location.hash && location.state["__hashScrollIntoViewOptions"] !== false
          ? ownerDocument.getElementById(location.hash)
          : null;
      if (fragment && view.contains(fragment)) {
        fragment.focus({ preventScroll: true });
        if (ownerDocument.activeElement === fragment) return;
      }
      if (!pathChanged) return;
      if (!fragment) window.scrollTo(0, 0);
      view.querySelector<HTMLElement>("[data-metro-page-heading]")?.focus({ preventScroll: true });
    };

    const unsubscribeBefore = router.subscribe("onBeforeNavigate", ({ fromLocation, toLocation, pathChanged }) => {
      if (pathChanged || entryKey(fromLocation) !== entryKey(toLocation)) capture(fromLocation);
      if (!pathChanged) return;
      // A navigation that was not started by a continuum link must not morph headings.
      if (!document.querySelector("[data-metro-continuum-source]")) clearContinuum();
    });
    const unsubscribeRendered = router.subscribe(
      "onRendered",
      ({ fromLocation, toLocation, pathChanged, hashChanged }) => {
        if (pathChanged || hashChanged || entryKey(fromLocation) !== entryKey(toLocation)) {
          // The router reports path and hash changes on the first render, before there is a page to leave.
          const navigated = fromLocation !== undefined;
          restore(toLocation, navigated && pathChanged, navigated && hashChanged);
        }
        if (!pathChanged) return;
        const source = continuumSession();
        if (source !== undefined) {
          const transition = document.activeViewTransition;
          if (transition) {
            const clear = (): void => {
              if (continuumSession() === source) clearContinuum();
            };
            void transition.finished.then(clear, clear);
          } else clearContinuum();
        }
      },
    );
    const onPageHide = (): void => capture(router.state.location);
    window.addEventListener("pagehide", onPageHide);
    restore(router.state.location);

    return () => {
      unsubscribeBefore();
      unsubscribeRendered();
      window.removeEventListener("pagehide", onPageHide);
      history.scrollRestoration = previous;
    };
  }, [router, viewRef]);
}
