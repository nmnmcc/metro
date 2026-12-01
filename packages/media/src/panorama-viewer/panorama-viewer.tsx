import { IconButton } from "@nmnmcc/metro-controls";
import { classes, useEvent, useMetroDirection, usePrefersReducedMotion } from "@nmnmcc/metro-core";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, PointerEvent, ReactElement } from "react";

import {
  frameSpeed,
  friction,
  headingOf,
  offsetOf,
  periodOf,
  restBeforeRelease,
  restingSpeed,
  turnsFor,
  wrap,
} from "./panorama.js";
import type { PanoramaSeam } from "./panorama.js";

/** Text the viewer shows or reads out. Override it to translate the viewer. */
export interface PanoramaViewerLabels {
  /** Name of the heading control, from the panorama's label. */
  view: (label: string) => string;
  /** Spoken heading, from whole degrees. */
  heading: (degrees: number) => string;
  lookLeft: string;
  lookRight: string;
}

const defaultLabels: PanoramaViewerLabels = {
  view: (label) => `${label}, 360° view. Use the arrow keys to look around.`,
  heading: (degrees) => `Facing ${degrees}°`,
  lookLeft: "Look left",
  lookRight: "Look right",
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
  const rtl = useMetroDirection() === "rtl";
  const reduced = usePrefersReducedMotion();
  const viewport = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [initial] = useState(() => wrap(Math.round(value ?? defaultValue), 360));
  const heading = useRef(initial);
  const offset = useRef<number | null>(null);
  const velocity = useRef(0);
  const frame = useRef(0);
  const drag = useRef<{ id: number; x: number; time: number } | null>(null);
  const [aspect, setAspect] = useState(2);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const period = periodOf(seam, aspect, size.height);
  const report = useEvent((next: number) => onValueChange?.(next));

  const paint = useEvent((): void => {
    if (period <= 0) return;
    offset.current ??= offsetOf(heading.current, period);
    const position = wrap(offset.current, period);
    if (strip.current) strip.current.style.translate = `${-position - period}px 0`;
    const next = headingOf(position, period);
    if (input.current) {
      input.current.value = String(next);
      input.current.setAttribute("aria-valuetext", labels.heading(next));
    }
    if (next === heading.current) return;
    heading.current = next;
    report(next);
  });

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

  // A new size or picture keeps the heading.
  useLayoutEffect(() => {
    offset.current = null;
    paint();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- paint again when a turn's width changes.
  }, [period, paint]);

  useLayoutEffect(() => {
    if (value === undefined || value === heading.current) return;
    cancelAnimationFrame(frame.current);
    heading.current = wrap(Math.round(value), 360);
    offset.current = null;
    paint();
  }, [value, paint]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const glide = (): void => {
    cancelAnimationFrame(frame.current);
    if (reduced) return;
    const step = (): void => {
      velocity.current *= friction;
      offset.current = (offset.current ?? 0) + velocity.current;
      paint();
      if (Math.abs(velocity.current) > restingSpeed) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  const turn = (distance: number): void => {
    cancelAnimationFrame(frame.current);
    if (reduced) {
      offset.current = (offset.current ?? 0) + distance;
      paint();
      return;
    }
    velocity.current = distance * (1 - friction);
    glide();
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return;
    cancelAnimationFrame(frame.current);
    velocity.current = 0;
    drag.current = { id: event.pointerId, x: event.clientX, time: event.timeStamp };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const current = drag.current;
    if (current?.id !== event.pointerId) return;
    const delta = current.x - event.clientX;
    velocity.current = frameSpeed(delta, event.timeStamp - current.time);
    offset.current = (offset.current ?? 0) + delta;
    drag.current = { id: event.pointerId, x: event.clientX, time: event.timeStamp };
    paint();
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    const current = drag.current;
    if (current?.id !== event.pointerId) return;
    drag.current = null;
    if (event.type === "pointercancel" || event.timeStamp - current.time > restBeforeRelease) velocity.current = 0;
    glide();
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

  const turns = turnsFor(size.width, period);
  const pictures = Array.from({ length: turns }, (_, copy) => (
    <span key={copy} className="metro-panorama-viewer-turn">
      <img
        src={src}
        alt=""
        draggable={false}
        onLoad={(event) => {
          const image = event.currentTarget;
          if (image.naturalHeight > 0) setAspect(image.naturalWidth / image.naturalHeight);
        }}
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
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div ref={strip} className="metro-panorama-viewer-strip" dir="ltr">
          {pictures}
        </div>
      </div>
      <input
        ref={input}
        type="range"
        className="metro-panorama-viewer-heading"
        min={0}
        max={359}
        step={1}
        defaultValue={initial}
        aria-label={labels.view(label)}
        aria-valuetext={labels.heading(initial)}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          cancelAnimationFrame(frame.current);
          offset.current = offsetOf(Number(event.currentTarget.value), period);
          paint();
        }}
      />
      {!hideButtons && (
        <>
          <IconButton
            icon="previous"
            label={start.label}
            className="metro-panorama-viewer-look metro-panorama-viewer-look--start"
            onClick={() => turn(start.distance)}
          />
          <IconButton
            icon="next"
            label={end.label}
            className="metro-panorama-viewer-look metro-panorama-viewer-look--end"
            onClick={() => turn(end.distance)}
          />
        </>
      )}
    </div>
  );
}
