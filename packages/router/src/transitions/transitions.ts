import { reducedMotion } from "@nmnmcc/metro-motion";
import type { AnyRouter, RouterOptions } from "@tanstack/react-router";

/** TanStack Router's view-transition option shape. */
type ViewTransitionOptions = Exclude<
  NonNullable<RouterOptions<AnyRouter["routeTree"], "never">["defaultViewTransition"]>,
  boolean
>;

/** View transition types set on the document while a Metro page transition runs. */
export type MetroTransitionType = "metro-forward" | "metro-back";

interface HistoryLocation {
  readonly pathname: string;
  readonly state: { readonly __TSR_index?: number };
}

/**
 * Picks the page transition for a navigation: forward when the history index grows (or for a replace to a new
 * page), back when it shrinks. Search- or hash-only changes keep the page in place, so they get no page transition.
 */
export function pageTransitionTypes(
  from: HistoryLocation | undefined,
  to: HistoryLocation,
): MetroTransitionType[] | false {
  if (!from || from.pathname === to.pathname) return false;
  // TanStack Router stores the history position under this key in each entry's state.
  const before = from.state["__TSR_index"] ?? 0;
  const after = to.state["__TSR_index"] ?? 0;
  return [after < before ? "metro-back" : "metro-forward"];
}

/**
 * The router's `defaultViewTransition`: Metro page motion runs as a native view transition (desktop: content
 * enters against the reading direction; phone: turnstile), with snapshot playback owned by Frame.
 */
export const metroViewTransition: ViewTransitionOptions = {
  types: ({ fromLocation, toLocation }) => !reducedMotion() && pageTransitionTypes(fromLocation, toLocation),
};

/** Router options that enable Metro navigation behavior. Spread into `createRouter({ routeTree, ...metroRouterDefaults })`. */
export const metroRouterDefaults: { defaultViewTransition: ViewTransitionOptions; scrollRestoration: false } = {
  defaultViewTransition: metroViewTransition,
  // `<Frame>` restores scroll position, content anchor and focus per history entry.
  scrollRestoration: false,
};
