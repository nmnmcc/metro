import { useContext, useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { createPortal } from "react-dom";

import { MetroContext, useMetro } from "./environment.js";

/**
 * Renders overlays into the nearest provider's portal host so they inherit theme tokens and direction.
 * Outside a provider it portals to `document.body`.
 */
export function MetroPortal({ children }: { children: ReactNode }): ReactElement | null {
  const environment = useContext(MetroContext);
  if (!environment) return typeof document === "undefined" ? null : createPortal(children, document.body);
  return environment.portal ? createPortal(children, environment.portal) : null;
}

/** Creates a nested portal host, for example, so a popup inside a modal dialog stays inside its focus trap. */
export function MetroPortalScope({ children }: { children: ReactNode }): ReactElement {
  const environment = useMetro();
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const scoped = useMemo(() => ({ ...environment, portal }), [environment, portal]);
  return (
    <MetroContext value={scoped}>
      {children}
      <div ref={setPortal} className="metro-portal-host" />
    </MetroContext>
  );
}
