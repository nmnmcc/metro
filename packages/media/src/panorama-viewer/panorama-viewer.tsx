import { IconButton } from "@nmnmcc/metro-controls";
import {
  classes,
  prefersReducedMotion,
  useControllableState,
  useEvent,
  useMetroDirection,
  usePrefersReducedMotion,
} from "@nmnmcc/metro-core";
import { animatePosition } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { bindDrag } from "@ui-sdk/core";
import { createVelocityTracker } from "@ui-sdk/core/gesture";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, PointerEvent as ReactPointerEvent, ReactElement } from "react";

import { glideOf, headingOf, offsetOf, periodOf, turnsFor } from "./panorama.js";
import type { PanoramaSeam } from "./panorama.js";

/** Text the viewer shows or reads out. Override it to translate the viewer. */
export interface PanoramaViewerLabels {
  /** Name of the heading control, from the panorama's label. */
  view: (label: string) => string;
  /** Spoken heading, from whole degrees. */
  heading: (degrees: number) => string;
  lookLeft: string;
  lookRight: string;
  /** Shown when the panorama picture couldn't load. */
  unavailable?: string | undefined;
}

const defaultLabels: PanoramaViewerLabels = {
  view: (label) => `${label}, 360° view. Use the arrow keys to look around.`,
  heading: (degrees) => `Facing ${degrees}°`,
  lookLeft: "Look left",
  lookRight: "Look right",
  unavailable: "The panorama couldn't load.",
};

export interface PanoramaViewerProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "defaultValue" | "onChange" | "role"
> {
  /** The panorama picture. */
  src: string;
  /** Name of the place or view, read with the heading control. */
  label: string;
  /**
   * `mirror` (the default) joins the photo and its mirror image into a seamless ring, for wide photos that do not
   * cover a full turn. `wrap` repeats the picture as it is, for pictures that already cover 360°.
   */
  seam?: PanoramaSeam | undefined;
  /** Heading in whole degrees, 0 to 359. */
  value?: number | undefined;
  defaultValue?: number | undefined;
  /** Runs when the whole-degree heading changes, during a drag or a glide too. */
  onValueChange?: ((value: number) => void) | undefined;
  /** Hides the Look left and Look right buttons, for example when the app puts them in its app bar. */
  hideButtons?: boolean | undefined;
  labels?: Partial<PanoramaViewerLabels> | undefined;
}

/** Distance of one arrow key press, in CSS px. A Look button turns four times as far. */
const keyStep = 80;

/**
 * A 360° view that pans sideways forever. Drag with mouse, touch or pen to look around; a flick keeps turning and
 * slows to a stop. Arrow keys turn in steps and Page Up and Page Down by half a view. The heading is a native range
 * input, so screen readers announce and change it. Reduced motion turns without gliding.
 */
export function PanoramaViewer({
  src,
  label,
  seam = "mirror",
  value,
  defaultValue = 0,
  onValueChange,
  hideButtons = false,
  labels: labelOverrides,
  className,
  ...props
}: PanoramaViewerProps): ReactElement {
  const labels: PanoramaViewerLabels = { ...defaultLabels, ...labelOverrides };
  const direction = useMetroDirection();
  const rtl = (props.dir ?? direction) === "rtl";
  const reduced = usePrefersReducedMotion();
  const viewport = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [heading, setHeading] = useControllableState({
    value: value === undefined ? undefined : headingOf(value, 360),
    defaultValue: headingOf(defaultValue, 360),
    onChange: onValueChange,
  });
  const displayed = useRef(heading);
  const requested = useRef(heading);
  const animation = useRef<MotionPlayback | null>(null);
  const turnTarget = useRef<number | null>(null);
  const drag = useRef<(() => void) | null>(null);
  const [picture, setPicture] = useState<{ src: string; aspect: number | null }>();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const aspect = src ? (picture?.src === src ? picture.aspect : undefined) : null;
  const period = periodOf(seam, aspect ?? 0, size.height);

  const paint = useEvent((position: number): void => {
    displayed.current = position;
    if (strip.current) {
      strip.current.style.translate = `${-offsetOf(position, period) - period}px 0`;
    }
  });
  const move = useEvent((position: number): void => {
    const next = headingOf(position, 360);
    const previous = headingOf(requested.current, 360);
    requested.current = position;
    if (value === undefined) paint(position);
    if (next !== previous) setHeading(next);
  });
  const stopMotion = useEvent((): void => {
    animation.current?.cancel();
    animation.current = null;
    turnTarget.current = null;
  });
  const stopDrag = useEvent((): void => {
    drag.current?.();
    drag.current = null;
  });
  const animate = (
    from: number,
    to: number,
    update = move,
    duration?: number,
    ease?: (progress: number) => number,
  ): void => {
    const motion = animatePosition(from, to, update, duration, ease);
    animation.current = motion;
    void motion.finished.finally(() => {
      if (animation.current === motion) {
        animation.current = null;
        turnTarget.current = null;
      }
    });
  };

  const syncHeading = useEvent((): void => {
    if (headingOf(requested.current, 360) === heading) paint(requested.current);
    else if (value !== undefined) {
      stopMotion();
      stopDrag();
      requested.current = heading;
      paint(heading);
    }
  });
  useLayoutEffect(syncHeading, [heading, syncHeading]);

  useLayoutEffect(() => {
    paint(displayed.current);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- repaint the same angle with the new geometry.
  }, [period, paint]);

  useLayoutEffect(() => {
    if (!reduced) return;
    const target = turnTarget.current;
    stopMotion();
    if (target !== null) move(target);
  }, [reduced, stopMotion, move]);

  useLayoutEffect(
    () => () => {
      stopMotion();
      stopDrag();
    },
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- cancel input that started on a different picture.
    [src, stopMotion, stopDrag],
  );

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (box) setSize((old) => (old.width === box.width && old.height === box.height ? old : box));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const turn = (distance: number): void => {
    if (period <= 0) return;
    const from = displayed.current;
    const target = (turnTarget.current ?? from) + (distance * 360) / period;
    stopMotion();
    stopDrag();
    turnTarget.current = target;
    animate(from, target);
  };

  const glide = useEvent((speed: number): void => {
    if (reduced || period <= 0) return;
    const release = glideOf(speed);
    if (!release) return;
    const from = requested.current;
    animate(
      from,
      from + (release.distance * 360) / period,
      (position) => {
        if (!prefersReducedMotion()) move(position);
      },
      release.duration,
      release.ease,
    );
  });
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (period <= 0 || event.button !== 0 || !event.isPrimary || drag.current) return;
    stopMotion();
    input.current?.focus({ preventScroll: true });
    const from = displayed.current;
    const startX = event.clientX;
    let lastX = startX;
    const tracker = createVelocityTracker({ staleAfter: 80 });
    tracker.add(event.timeStamp, -startX);
    const dragTo = (pointer: PointerEvent): void => {
      lastX = pointer.clientX;
      tracker.add(pointer.timeStamp, -lastX);
      move(from + ((startX - lastX) * 360) / period);
    };
    drag.current = bindDrag(event.currentTarget, event.nativeEvent, {
      onMove: ({ event: pointer }) => dragTo(pointer),
      onEnd(up, canceled) {
        drag.current = null;
        if (canceled) return;
        if (lastX !== up.clientX) dragTo(up);
        glide(tracker.velocity(up.timeStamp));
      },
    });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    const half = (viewport.current?.clientWidth ?? 0) / 2;
    if (event.key === "ArrowRight") turn(rtl ? -keyStep : keyStep);
    else if (event.key === "ArrowLeft") turn(rtl ? keyStep : -keyStep);
    else if (event.key === "ArrowUp") turn(keyStep);
    else if (event.key === "ArrowDown") turn(-keyStep);
    else if (event.key === "PageDown") turn(half);
    else if (event.key === "PageUp") turn(-half);
    else return;
    event.preventDefault();
  };

  const turns = src ? turnsFor(size.width, period) : 0;
  const pictures = Array.from({ length: turns }, (_, copy) => (
    <span key={`${src}:${copy}`} className="metro-panorama-viewer-turn">
      <img
        src={src}
        alt=""
        draggable={false}
        onLoad={
          copy === 0
            ? (event) => {
                const { naturalWidth, naturalHeight } = event.currentTarget;
                setPicture({
                  src,
                  aspect: naturalHeight > 0 && naturalWidth > 0 ? naturalWidth / naturalHeight : null,
                });
              }
            : undefined
        }
        onError={copy === 0 ? () => setPicture({ src, aspect: null }) : undefined}
      />
      {seam === "mirror" && <img src={src} alt="" draggable={false} className="metro-panorama-viewer-mirror" />}
    </span>
  ));
  // The start button looks toward the start edge: left, or right in right-to-left layouts.
  const look = (toward: "start" | "end"): { label: string; distance: number } => {
    const left = (toward === "start") !== rtl;
    return { label: left ? labels.lookLeft : labels.lookRight, distance: (left ? -1 : 1) * keyStep * 4 };
  };
  const start = look("start");
  const end = look("end");

  return (
    <div {...props} className={classes("metro-panorama-viewer", className)}>
      <div
        ref={viewport}
        className="metro-panorama-viewer-viewport"
        data-ready={period > 0 || undefined}
        dir="ltr"
        onPointerDown={onPointerDown}
      >
        <div ref={strip} className="metro-panorama-viewer-strip">
          {pictures}
        </div>
      </div>
      <output className="metro-panorama-viewer-status">
        {aspect === null ? (labels.unavailable ?? defaultLabels.unavailable) : null}
      </output>
      <input
        ref={input}
        type="range"
        className="metro-panorama-viewer-heading"
        min={0}
        max={359}
        step={1}
        value={heading}
        aria-label={labels.view(label)}
        aria-valuetext={labels.heading(heading)}
        aria-disabled={period <= 0 || undefined}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          if (period <= 0) return;
          stopMotion();
          stopDrag();
          move(Number(event.currentTarget.value));
        }}
      />
      {!hideButtons && (
        <>
          <IconButton
            icon="previous"
            label={start.label}
            className="metro-panorama-viewer-look metro-panorama-viewer-look--start"
            aria-disabled={period <= 0 || undefined}
            onClick={() => turn(start.distance)}
          />
          <IconButton
            icon="next"
            label={end.label}
            className="metro-panorama-viewer-look metro-panorama-viewer-look--end"
            aria-disabled={period <= 0 || undefined}
            onClick={() => turn(end.distance)}
          />
        </>
      )}
    </div>
  );
}
