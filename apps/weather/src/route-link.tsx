import type { ComponentPropsWithRef, MouseEvent, ReactElement } from "react";

import { navigate, routeHref } from "./routes.js";
import type { Route } from "./routes.js";

export interface RouteLinkProps extends Omit<ComponentPropsWithRef<"a">, "href"> {
  readonly to: Route;
  /** Replace the current history entry instead of adding one (switching views of the same page). */
  readonly replace?: boolean;
}

/** A real link to an in-app page. A plain click navigates inside the app and keeps a history entry for Back. */
export function RouteLink({ to, replace = false, onClick, children, ...props }: RouteLinkProps): ReactElement {
  return (
    <a
      {...props}
      href={routeHref(to)}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        const { target } = event.currentTarget;
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          (target && target !== "_self") ||
          event.currentTarget.hasAttribute("download")
        )
          return;
        event.preventDefault();
        navigate(to, { replace });
      }}
    >
      {children}
    </a>
  );
}
