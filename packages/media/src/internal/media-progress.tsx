import { useMetroDirection, usePrefersReducedMotion } from "@nmnmcc/metro-core";
import { startMotion } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef } from "react";
import type { ReactElement } from "react";

/** Indeterminate playback and map progress. The dots exist only for the current wait. */
export function MediaProgress({ label }: { label: string }): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const direction = useMetroDirection();
  const reduced = usePrefersReducedMotion();
  useLayoutEffect(() => {
    const element = root.current;
    if (!element || reduced) return;
    const rtl = getComputedStyle(element).direction === "rtl";
    const frames = rtl
      ? [{ translate: "1rem 0" }, { translate: "calc(-100cqi - 1rem) 0" }]
      : [{ translate: "-1rem 0" }, { translate: "calc(100cqi + 1rem) 0" }];
    const playbacks = Array.from(element.querySelectorAll("span"), (dot, index) =>
      startMotion(dot, frames, {
        duration: 3500,
        delay: index * 200,
        iterations: Infinity,
        easing: "cubic-bezier(0.2, 0.8, 0.8, 0.2)",
      }),
    );
    return () => {
      for (const playback of playbacks) playback.cancel();
    };
  }, [direction, reduced]);
  return (
    <div ref={root} className="metro-media-progress">
      <progress className="metro-visually-hidden" aria-label={label} />
      {Array.from({ length: 5 }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  );
}
