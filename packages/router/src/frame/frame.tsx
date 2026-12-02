import { classes, mergeRefs, useMetroDirection, useMetroPlatform } from "@nmnmcc/metro-core";
import type { Direction, Platform } from "@nmnmcc/metro-core";
import { Outlet, useRouterState } from "@tanstack/react-router";
import { useLayoutEffect, useMemo, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";

import { useViewRestoration } from "../restoration/use-view-restoration.js";
import { usePageMotion } from "./use-page-motion.js";

export interface FrameProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  /** Content to render; defaults to the matched child route (`<Outlet />`). */
  children?: ReactNode;
}

function markFrame(root: HTMLElement, platform: Platform, dir: Direction): () => void {
  root.dataset["metroFrame"] = platform;
  root.dataset["metroFrameDirection"] = dir;
  return () => {
    delete root.dataset["metroFrame"];
    delete root.dataset["metroFrameDirection"];
  };
}

/**
 * The navigation frame: hosts the current page, runs Metro page transitions (desktop entrance, phone turnstile,
 * continuum), and restores each history entry's position and focus.
 *
 * Each page mounts fresh when the path changes, so page-level state belongs in the URL (search params) or in a
 * store; filters and sort orders kept in search params come back with Back for free.
 */
export function Frame({ children, className, ref, ...props }: FrameProps): ReactElement {
  const view = useRef<HTMLDivElement>(null);
  const frameRef = useMemo(() => mergeRefs(view, ref), [ref]);
  const pathname = useRouterState({ select: (state) => state.matches.at(-1)?.pathname ?? state.location.pathname });
  const platform = useMetroPlatform();
  const dir = useMetroDirection();
  useViewRestoration(view);
  usePageMotion(view, platform, dir);

  useLayoutEffect(() => {
    const root = view.current?.ownerDocument.documentElement;
    return root ? markFrame(root, platform, dir) : undefined;
  }, [platform, dir]);

  return (
    <div {...props} ref={frameRef} className={classes("metro-frame", className)} data-metro-frame="">
      <div key={pathname} className="metro-frame-page">
        {children ?? <Outlet />}
      </div>
    </div>
  );
}
