import { Portal } from "@zag-js/react";
import type { ReactElement, ReactNode } from "react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Environment, useMetroDirection, useMetroEnvironment } from "./environment.js";

export function MetroPortal({ children }: { children: ReactNode }): ReactElement | null {
  const environment = useMetroEnvironment();
  if (!environment) return <Portal>{children}</Portal>;
  return environment.portal ? createPortal(children, environment.portal) : null;
}

export function MetroPortalScope({ children }: { children: ReactNode }): ReactElement {
  const dir = useMetroDirection();
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);

  return (
    <Environment value={{ dir, portal }}>
      {children}
      <div ref={setPortal} className="metro-portal-host" />
    </Environment>
  );
}
