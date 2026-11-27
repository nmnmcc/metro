import { classes, usePrefersReducedMotion } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { startMotion } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";
import { useForwardedRef } from "../field/use-ref-callback.js";

export interface ProgressRingProps extends Omit<ComponentPropsWithRef<"div">, "children" | "role"> {
  /** Whether the ring spins. An inactive ring shows nothing and is not announced. Defaults to `true`. */
  active?: boolean;
  /** Diameter: `small` 20px (default), `medium` 40px, `large` 60px, or a number of px. */
  size?: "small" | "medium" | "large" | number;
}

const sizes = { small: 20, medium: 40, large: 60 } as const;

function orbitFrames(index: number): Keyframe[] {
  const angle = (degrees: number): string => `${degrees - index * 6}deg`;
  return [
    { offset: 0, opacity: 0, rotate: angle(-110), easing: "cubic-bezier(0.02, 0.33, 0.38, 0.77)" },
    { offset: 0.0001, opacity: 1 },
    { offset: 0.10058, rotate: angle(10), easing: "linear" },
    { offset: 0.27875, rotate: angle(93), easing: "cubic-bezier(0.57, 0.17, 0.95, 0.75)" },
    { offset: 0.37561, rotate: angle(205), easing: "cubic-bezier(0, 0.19, 0.07, 0.72)" },
    { offset: 0.46852, rotate: angle(357), easing: "linear" },
    { offset: 0.64646, rotate: angle(439), easing: "cubic-bezier(0, 0, 0.95, 0.37)" },
    { offset: 0.74564, opacity: 1 },
    { offset: 0.74727, rotate: angle(585) },
    { offset: 0.74797, opacity: 0, rotate: angle(585) },
    { offset: 1, opacity: 0, rotate: angle(585) },
  ];
}

/**
 * Metro progress ring, for work of unknown length that blocks input (METRO.md §6.3): dots that chase each other
 * around a circle — crawling over the top, racing through the bottom — twice per loop, 167 ms apart. Five dots,
 * six from the large size. Name the indeterminate native `<progress>` with `aria-label` or `aria-labelledby`.
 */
export function ProgressRing({
  active = true,
  size = "small",
  className,
  style,
  ref,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  ...props
}: ProgressRingProps): ReactElement {
  const diameter = typeof size === "number" ? size : sizes[size];
  const count = diameter >= sizes.large ? 6 : 5;
  const element = useRef<HTMLDivElement>(null);
  const startedAt = useRef<number | null>(null);
  const attach = useForwardedRef(ref, element);
  const reduced = usePrefersReducedMotion();
  useLayoutEffect(() => {
    const ring = element.current;
    if (!active || reduced || !ring) {
      startedAt.current = null;
      return;
    }
    // The number of dots can change with the size. Keep their phase on the same clock.
    const time = ring.ownerDocument.timeline.currentTime;
    const now = typeof time === "number" ? time : 0;
    const elapsed = now - (startedAt.current ??= now);
    const orbits = ring.querySelectorAll(".metro-progress-ring-orbit");
    const playbacks = Array.from({ length: count }, (_, index) =>
      startMotion(orbits.item(index), orbitFrames(index), {
        duration: 4305,
        delay: index * 167 - elapsed,
        iterations: Infinity,
      }),
    );
    return () => {
      for (const playback of playbacks) playback.cancel();
    };
  }, [active, count, reduced]);
  // Small rings get a slightly larger dot so it stays visible.
  const dot = diameter <= 40 ? diameter / 10 + 1 : diameter / 10;
  const merged: MetroStyle = {
    ...style,
    "--metro-progress-ring-size": `${diameter / 16}rem`,
    "--metro-progress-ring-dot": `${dot / 16}rem`,
  };
  return (
    <div
      {...props}
      ref={attach}
      data-state={active ? "active" : "inactive"}
      style={merged}
      className={classes("metro-progress-ring", className)}
    >
      {active && (
        <progress
          className="metro-visually-hidden"
          aria-label={ariaLabel}
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
        />
      )}
      {active &&
        Array.from({ length: count }, (_, index) => {
          const orbit: MetroStyle = { "--metro-progress-ring-index": index };
          return (
            <span key={index} className="metro-progress-ring-orbit" style={orbit} aria-hidden="true">
              <span className="metro-progress-ring-dot" />
            </span>
          );
        })}
    </div>
  );
}
