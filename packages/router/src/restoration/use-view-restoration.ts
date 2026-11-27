import { readView, restoreView, savedView } from "@nmnmcc/metro-core";
import type { ViewSnapshot } from "@nmnmcc/metro-core";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { clearContinuum, continuumSession } from "../continuum/continuum.js";

const storageKey = (key: string): string => `metro-view:${key}`;

interface KeyedLocation {
  readonly state: { readonly __TSR_key?: string };
}

const entryKey = (location: KeyedLocation | undefined): string | undefined => location?.state.__TSR_key;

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

    const capture = (location: KeyedLocation | undefined): void => {
      const key = entryKey(location);
      const view = viewRef.current;
      if (!key || !view) return;
      const snapshot = readView(view);
      snapshots.current.set(key, snapshot);
      persist(key, snapshot);
    };

    const restore = (location: KeyedLocation, navigated: boolean): void => {
      const view = viewRef.current;
      const key = entryKey(location);
      if (!view || !key) return;
      const snapshot = snapshots.current.get(key) ?? savedView(storageKey(key));
      if (snapshot) {
        restoreView(view, snapshot);
      } else if (navigated) {
        window.scrollTo(0, 0);
        view.querySelector<HTMLElement>("[data-metro-page-heading]")?.focus({ preventScroll: true });
      }
    };

    const unsubscribeBefore = router.subscribe("onBeforeNavigate", ({ fromLocation, pathChanged }) => {
      if (!pathChanged) return;
      capture(fromLocation);
      // A navigation that was not started by a continuum link must not morph headings.
      if (!document.querySelector("[data-metro-continuum-source]")) clearContinuum();
    });
    const unsubscribeRendered = router.subscribe("onRendered", ({ toLocation, pathChanged }) => {
      if (!pathChanged) return;
      restore(toLocation, true);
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
    });
    const onPageHide = (): void => capture(router.state.location);
    window.addEventListener("pagehide", onPageHide);
    restore(router.state.location, false);

    return () => {
      unsubscribeBefore();
      unsubscribeRendered();
      window.removeEventListener("pagehide", onPageHide);
      history.scrollRestoration = previous;
    };
  }, [router, viewRef]);
}
