import { useCallback, useSyncExternalStore } from "react";

/** Watches a media query. Returns `serverValue` during SSR. */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

/** Whether the user asked the host to reduce motion. Updates when the setting changes. */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

/** Non-hook check for imperative code paths (animations). */
export function prefersReducedMotion(): boolean {
  return "matchMedia" in globalThis && matchMedia("(prefers-reduced-motion: reduce)").matches;
}
