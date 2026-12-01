import { enterContent } from "@nmnmcc/metro";
import { useLayoutEffect, useRef } from "react";
import type { ReactElement, ReactNode } from "react";

import { useEdition } from "../state.js";

/** Whether the first download of the edition has finished. */
export function useReady(): boolean {
  const { loading, version } = useEdition();
  return !(loading && version === 0);
}

/**
 * Shows its content once the edition has downloaded, and plays the content entrance each time a new edition
 * arrives. Until then the page keeps only its title and the loading dots.
 */
export function Ready({ children }: { children: ReactNode }): ReactElement | null {
  const ready = useReady();
  const { version } = useEdition();
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = root.current;
    if (!element || !ready) return;
    element.dataset["edition"] = String(version);
    const controller = new AbortController();
    void enterContent(element.children, { signal: controller.signal });
    return () => controller.abort();
  }, [version, ready]);
  if (!ready) return null;
  return (
    <div ref={root} className="news-ready">
      {children}
    </div>
  );
}
