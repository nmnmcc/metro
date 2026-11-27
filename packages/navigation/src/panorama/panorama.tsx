import { classes, mergeRefs, useControllableState, useEvent, usePrefersReducedMotion } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { Children, isValidElement, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, ReactElement, ReactNode } from "react";
import {
  canonicalPosition,
  headerBreakpoints,
  headerDrift,
  lastRest,
  linearKeyframes,
  panoramaGeometry,
  parallaxBreakpoints,
  restRange,
  sectionAt,
  sectionTarget,
  settlePanorama,
  unwrappedParallax,
  wrapCopies,
} from "../gesture/gesture.js";
import type { PanoramaGeometry, PanoramaSettle } from "../gesture/gesture.js";
import {
  forwardScroll,
  isRtl,
  linkToScroll,
  nestedScrollCanTake,
  scrollRange,
  scrollToForward,
} from "../gesture/scroller.js";
import { useDrag } from "../gesture/use-drag.js";
import { useScrollMotion } from "../gesture/use-scroll-motion.js";
import { createWheelStepper, wheelPixels } from "../gesture/wheel.js";
import { bindWrapLayers, refreshWrapLayers } from "../gesture/wrap-layers.js";

/** The real (not copied) section slots of a panorama scroller. */
const realSlots = ":scope > [data-metro-slot]:not([inert])";

export interface PanoramaSectionProps extends Omit<ComponentPropsWithRef<"div">, "title"> {
  /** Identifies the section for `value` / `onValueChange` of the panorama. */
  value: string;
  /** Section title. Optional: a section without one reserves no space for it. */
  header?: ReactNode;
  /**
   * A wide section is laid out sideways and may be wider than the screen: it pans freely inside, snaps to either
   * edge, and its header drifts at half speed so it stays readable. Other sections snap to their start edge.
   */
  wide?: boolean;
  /** Heading level of the section title. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
}

/**
 * One section of a {@link Panorama}: an optional header and content that scrolls vertically inside the section
 * (never in parallel with the panorama's horizontal pan).
 */
export function PanoramaSection({
  value,
  header,
  wide = false,
  headingLevel = 2,
  id,
  tabIndex = -1,
  className,
  children,
  ...props
}: PanoramaSectionProps): ReactElement {
  const headerId = useId();
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      {...props}
      id={id}
      role="group"
      tabIndex={tabIndex}
      aria-labelledby={header ? headerId : undefined}
      data-value={value}
      className={classes("metro-panorama-section", wide && "metro-panorama-section--wide", className)}
    >
      {header && (
        <Heading id={headerId} className="metro-panorama-section-header">
          {header}
        </Heading>
      )}
      <div className="metro-panorama-section-content">{children}</div>
    </div>
  );
}

export interface PanoramaProps extends Omit<
  ComponentPropsWithRef<"div">,
  "title" | "defaultValue" | "onChange" | "children"
> {
  /** Panorama title: identifies the app or hub and spans the whole canvas, moving slower than the sections. */
  title: ReactNode;
  /** PanoramaSection elements. Keep to five or fewer. */
  children: ReactNode;
  /** CSS image for the background layer (a photo or gradient). It moves slower than the sections. */
  background?: string;
  /** Width of the background image in logical px (phone: 480–1024 for a 480 px screen). */
  backgroundWidth?: number;
  /** Value of the section in view. */
  value?: string;
  /** Section shown first. Return users to the section they left on their next visit. */
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Wrap from the last section to the first and back (default). Turns off when everything fits on screen. */
  loop?: boolean;
  /** Announced when the section changes: "2 of 4". */
  positionLabel?: (position: number, count: number) => string;
  /** Heading level of the title. */
  headingLevel?: 1 | 2 | 3;
}

interface Measured {
  readonly viewport: number;
  readonly widths: readonly number[];
  readonly titleWidth: number;
  readonly titlePeriod: number;
  readonly background: number;
}

function restProgress(geometry: PanoramaGeometry, index: number, position: number): number {
  const [start, end] = restRange(geometry, index);
  return end > start ? Math.max(0, Math.min(1, (position - start) / (end - start))) : 0;
}

/**
 * Metro panorama: a long horizontal canvas of sections behind one title (METRO.md §4). Three layers move at
 * their own rates: the sections follow the finger 1:1, the background image and the title move slower in
 * proportion to their widths (parallax). Each section is narrower than the screen so the next one peeks in;
 * a flick moves exactly one section, a slow pan snaps to the nearest, and the canvas wraps from the last
 * section to the first with the title and background following without a jump.
 *
 * Touch and pen pan natively (scroll snapping with `scroll-snap-stop: always`, with scroll-linked layers);
 * mouse drags, the wheel and the keyboard (Left/Right, mirrored for right-to-left; Home/End) use the same
 * snapping rules. With reduced motion the layers hold still.
 */
export function Panorama({
  title,
  children,
  background,
  backgroundWidth = 1024,
  value,
  defaultValue,
  onValueChange,
  loop = true,
  positionLabel = (position, count) => `${position} of ${count}`,
  headingLevel = 1,
  className,
  style,
  ref,
  "aria-label": ariaLabel,
  ...props
}: PanoramaProps): ReactElement {
  const sections = Children.toArray(children).filter((child) => isValidElement<PanoramaSectionProps>(child));
  const values = sections.map((section) => section.props.value);
  const [selected, setSelected] = useControllableState({
    value,
    defaultValue: defaultValue ?? values[0] ?? "",
    onChange: onValueChange,
  });
  const selectedIndex = Math.max(0, values.indexOf(selected));
  const reduced = usePrefersReducedMotion();
  const titleId = useId();
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const titleLayer = useRef<HTMLDivElement>(null);
  const backgroundLayer = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<Measured | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const { target: scrollTarget, cancel: cancelSlide, play: playSlide } = useScrollMotion(scroller, "x");
  const destination = useRef<(PanoramaSettle & { value: string; progress: number }) | null>(null);
  const dragging = useRef(false);
  const rest = useRef({ index: selectedIndex, value: values[selectedIndex], progress: 0 });
  const lastSelected = useRef(selected);
  const latest = useRef({ selectedIndex, values });
  useLayoutEffect(() => {
    latest.current = { selectedIndex, values };
  });

  const wideFlags = sections.map((section) => (section.props.wide ? "1" : "0")).join("");
  const geometry: PanoramaGeometry | null = useMemo(
    () =>
      measured
        ? panoramaGeometry(
            Array.from(wideFlags, (flag, index) => ({
              width: measured.widths[index] ?? 0,
              horizontal: flag === "1",
            })),
            measured.viewport,
            loop,
          )
        : null,
    [measured, loop, wideFlags],
  );
  const copies = useMemo(
    () =>
      geometry && measured
        ? wrapCopies(
            measured.widths.map((width) => width + geometry.gap),
            measured.viewport,
            geometry.wrap,
          )
        : { leading: [], trailing: [], lead: 0 },
    [geometry, measured],
  );

  // Measure the viewport, the sections and the title.
  useLayoutEffect(() => {
    const element = scroller.current;
    const titleElement = titleLayer.current;
    if (!element || !titleElement) return;
    const measure = (): void => {
      const slots = Array.from(element.querySelectorAll<HTMLElement>(realSlots));
      const original = titleElement.querySelector<HTMLElement>("[data-metro-title-original]");
      const text = original?.querySelector<HTMLElement>(".metro-panorama-title-text");
      const inset = original ? Number.parseFloat(getComputedStyle(original).paddingInlineStart) || 0 : 0;
      const next: Measured = {
        viewport: element.clientWidth,
        widths: slots.map((slot) => slot.offsetWidth),
        titleWidth: text ? text.offsetWidth + inset : 0,
        titlePeriod: original?.offsetWidth ?? element.clientWidth,
        background: (backgroundLayer.current?.offsetWidth ?? 3 * element.clientWidth) / 3,
      };
      setMeasured((previous) =>
        previous &&
        previous.viewport === next.viewport &&
        previous.titleWidth === next.titleWidth &&
        previous.titlePeriod === next.titlePeriod &&
        previous.background === next.background &&
        previous.widths.length === next.widths.length &&
        previous.widths.every((width, index) => width === next.widths[index])
          ? previous
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(titleElement);
    for (const slot of element.querySelectorAll(realSlots)) observer.observe(slot);
    return () => observer.disconnect();
  }, [sections.length]);

  const select = useEvent((index: number, position: number) => {
    const next = latest.current.values[index];
    if (!geometry || next === undefined) return;
    const element = scroller.current;
    const section = element?.querySelector<HTMLElement>(
      `:scope > [data-metro-slot="${index}"]:not([inert]) .metro-panorama-section`,
    );
    const focused = element?.ownerDocument.activeElement;
    if (element && focused && focused !== element && element.contains(focused)) {
      const view = element.getBoundingClientRect();
      const bounds = focused.getBoundingClientRect();
      if (bounds.right <= view.left || bounds.left >= view.right) {
        (section ?? element).focus({ preventScroll: true });
      }
    }
    const previous = rest.current.value;
    rest.current = { index, value: next, progress: restProgress(geometry, index, position) };
    if (previous === next) return;
    const header = section?.querySelector(".metro-panorama-section-header")?.textContent.trim() ?? "";
    setAnnouncement(`${header} ${positionLabel(index + 1, latest.current.values.length)}`.trim());
    if (index !== latest.current.selectedIndex) setSelected(next);
  });

  const moveTo = useEvent((target: PanoramaSettle): void => {
    const element = scroller.current;
    const targetValue = latest.current.values[target.index];
    if (!element || !geometry || targetValue === undefined) return;
    const finalPosition = geometry.wrap ? canonicalPosition(target.position, geometry.total) : target.position;
    destination.current = {
      ...target,
      value: targetValue,
      progress: restProgress(geometry, target.index, finalPosition),
    };
    const finish = (scroller: HTMLElement, scroll: number): void => {
      const position = scroll - copies.lead;
      const canonical = geometry.wrap ? canonicalPosition(position, geometry.total) : position;
      if (canonical !== position) {
        scrollToForward(scroller, "x", copies.lead + canonical);
        refreshWrapLayers(scroller);
      }
      destination.current = null;
      select(target.index, canonical);
    };
    const wanted = copies.lead + target.position;
    if (!geometry.wrap || (wanted >= 0 && wanted <= scrollRange(element, "x"))) {
      playSlide(wanted, finish);
      return;
    }
    // The latest target may be beyond the rendered copies. Cross the visible seam first, then rebase.
    const seam = wanted < 0 ? 0 : copies.lead + geometry.total;
    const equivalent = wanted < 0 ? geometry.total : copies.lead;
    const next = copies.lead + canonicalPosition(target.position, geometry.total);
    playSlide(seam, (scroller) => {
      scrollToForward(scroller, "x", equivalent);
      refreshWrapLayers(scroller);
      playSlide(next, finish);
    });
  });

  // Re-anchor in the real sections after layout changes while snap is disabled, including during first paint.
  const layoutKey = geometry
    ? JSON.stringify([geometry.viewport, geometry.wrap, geometry.sections.map((section) => section.width), values])
    : "";
  const wraps = geometry?.wrap ?? false;
  const resetLayout = useEvent((element: HTMLElement): void => {
    if (!geometry) return;
    const pending = scrollTarget.current === null ? null : destination.current;
    const selectionChanged = lastSelected.current !== selected && rest.current.value !== selected;
    const anchor = selectionChanged ? null : (pending ?? rest.current);
    const anchorIndex = anchor?.value === undefined ? -1 : values.indexOf(anchor.value);
    const index = anchorIndex < 0 ? selectedIndex : anchorIndex;
    const progress = anchorIndex < 0 ? 0 : (anchor?.progress ?? 0);
    const [start, end] = restRange(geometry, index);
    const position = start + (end - start) * progress;
    cancelSlide(false);
    destination.current = null;
    dragging.current = false;
    element.dataset["metroSettling"] = "";
    scrollToForward(element, "x", copies.lead + position);
    refreshWrapLayers(element);
    if (pending && anchor === pending && anchorIndex >= 0) select(index, position);
    else rest.current = { index, value: values[index], progress };
    delete element.dataset["metroSettling"];
  });
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || !layoutKey || !wraps) return;
    return bindWrapLayers(element);
  }, [layoutKey, wraps]);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || !layoutKey) return;
    resetLayout(element);
  }, [layoutKey, resetLayout]);

  // Controlled changes retarget in flight, except when the parent is echoing the selected section.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || !geometry || lastSelected.current === selected) return;
    lastSelected.current = selected;
    const pending = scrollTarget.current === null ? null : destination.current;
    if (pending ? pending.index === selectedIndex : rest.current.index === selectedIndex) return;
    const position = forwardScroll(element, "x") - copies.lead;
    moveTo({ index: selectedIndex, position: sectionTarget(geometry, selectedIndex, position) });
  }, [selected, selectedIndex, geometry, copies.lead, moveTo, scrollTarget]);

  // Only native touch/pen/trackpad scrolling uses scrollend as its completion signal.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || !geometry) return;
    const scrollEnd = (): void => {
      if (scrollTarget.current !== null || dragging.current) return;
      // WebKit can deliver scrollend for the resized viewport before ResizeObserver updates the geometry.
      if (element.clientWidth !== geometry.viewport) return;
      const position = forwardScroll(element, "x") - copies.lead;
      const canonical = geometry.wrap ? canonicalPosition(position, geometry.total) : position;
      const last = lastRest(geometry);
      const index =
        !geometry.wrap && last > 0 && canonical >= last - 0.5
          ? geometry.sections.length - 1
          : sectionAt(geometry, Math.abs(canonical) < 0.5 ? 0 : canonical);
      const [start, end] = restRange(geometry, index);
      // A wheel gesture taking over programmatic motion can finish before native snapping is reapplied.
      if (canonical < start - 0.5 || canonical > end + 0.5) {
        moveTo(settlePanorama({ geometry, position, velocity: 0, from: index }));
        return;
      }
      if (canonical !== position) {
        element.dataset["metroSettling"] = "";
        scrollToForward(element, "x", copies.lead + canonical);
        refreshWrapLayers(element);
        delete element.dataset["metroSettling"];
      }
      select(index, canonical);
    };
    element.addEventListener("scrollend", scrollEnd);
    return () => {
      element.removeEventListener("scrollend", scrollEnd);
    };
  }, [geometry, copies.lead, moveTo, select, scrollTarget]);

  // Parallax: background, title and wide-section headers follow the same scroll position.
  useLayoutEffect(() => {
    const element = scroller.current;
    const titleElement = titleLayer.current;
    const backgroundElement = backgroundLayer.current;
    if (!element || !titleElement || !backgroundElement || !geometry || !measured) return;
    const cleanups: (() => void)[] = [];
    const min = -copies.lead;
    const max = scrollRange(element, "x") - copies.lead;
    const still = reduced;
    const titleLayerModel = { width: measured.titleWidth, period: measured.titlePeriod };
    const backgroundModel = { width: measured.background, period: measured.background };
    cleanups.push(
      linkToScroll(
        titleElement,
        element,
        "x",
        linearKeyframes(
          (p) => measured.titlePeriod + (still ? 0 : unwrappedParallax(titleLayerModel, geometry, p)),
          parallaxBreakpoints(geometry),
          min,
          max,
        ),
      ),
      linkToScroll(
        backgroundElement,
        element,
        "x",
        linearKeyframes(
          (p) => measured.background + (still ? 0 : unwrappedParallax(backgroundModel, geometry, p)),
          parallaxBreakpoints(geometry),
          min,
          max,
        ),
      ),
    );
    geometry.sections.forEach((section, index) => {
      if (!section.wide || still) return;
      const frames = linearKeyframes(
        (p) => -headerDrift(geometry, index, p),
        headerBreakpoints(geometry, index),
        min,
        max,
      );
      for (const header of element.querySelectorAll<HTMLElement>(
        `:scope > [data-metro-slot="${index}"] .metro-panorama-section-header`,
      ))
        cleanups.push(linkToScroll(header, element, "x", frames));
    });
    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, [geometry, measured, copies.lead, reduced]);

  const step = useEvent((direction: 1 | -1): void => {
    const element = scroller.current;
    if (!element || !geometry || dragging.current) return;
    const pending = scrollTarget.current === null ? null : destination.current;
    const position = pending?.position ?? forwardScroll(element, "x") - copies.lead;
    const from = pending?.index ?? rest.current.index;
    moveTo(settlePanorama({ geometry, position, velocity: direction * 4, from }));
  });

  // Mouse pans (touch and pen use the native scroller).
  const dragStart = useRef({ position: 0, index: 0 });
  useDrag(scroller, {
    axis: "x",
    disabled: !geometry,
    onStart: () => {
      const element = scroller.current;
      if (!element || !geometry) return false;
      cancelSlide(false);
      const position = forwardScroll(element, "x");
      const offset = position - copies.lead;
      const from = sectionAt(geometry, offset);
      const index = settlePanorama({ geometry, position: offset, velocity: 0, from }).index;
      dragStart.current = { position, index };
      element.dataset["metroSettling"] = "";
      dragging.current = true;
      return true;
    },
    onMove: (delta) => {
      const element = scroller.current;
      if (!element) return;
      scrollToForward(element, "x", dragStart.current.position + (isRtl(element) ? delta : -delta));
    },
    onEnd: (delta, velocity) => {
      const element = scroller.current;
      dragging.current = false;
      if (!element || !geometry) return;
      const rtl = isRtl(element);
      moveTo(
        settlePanorama({
          geometry,
          position: dragStart.current.position + (rtl ? delta : -delta) - copies.lead,
          velocity: rtl ? velocity : -velocity,
          from: dragStart.current.index,
        }),
      );
    },
  });

  // A vertical wheel moves one section per notch unless a list inside the section can scroll.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const stepper = createWheelStepper();
    const wheel = (event: WheelEvent): void => {
      if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      if (nestedScrollCanTake(event.target, element, event.deltaY)) return;
      event.preventDefault();
      const direction = stepper.push(wheelPixels(event.deltaY, event.deltaMode, element.clientWidth), event.timeStamp);
      if (direction) step(direction);
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [step]);

  const keyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target instanceof Element && event.target.closest("input,textarea,select,[contenteditable]")) return;
    const rtl = isRtl(event.currentTarget);
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const backward = rtl ? "ArrowRight" : "ArrowLeft";
    if (event.key === forward || event.key === backward) {
      if (
        event.target !== event.currentTarget &&
        event.target instanceof Element &&
        event.target.closest("[role=slider],[role=tablist],[role=radiogroup]")
      )
        return;
      event.preventDefault();
      step(event.key === forward ? 1 : -1);
    } else if ((event.key === "Home" || event.key === "End") && event.target === event.currentTarget) {
      event.preventDefault();
      if (geometry && !dragging.current) {
        const index = event.key === "Home" ? 0 : sections.length - 1;
        moveTo({ index, position: restRange(geometry, index)[0] });
      }
    }
  };

  const slot = (
    section: ReactElement<PanoramaSectionProps>,
    index: number,
    key: string,
    copy: boolean,
  ): ReactElement => (
    <div
      key={key}
      data-metro-slot={index}
      className={classes("metro-panorama-slot", section.props.wide && "metro-panorama-slot--wide")}
      {...(copy ? { inert: true, "aria-hidden": true, style: { inlineSize: geometry?.sections[index]?.width } } : {})}
    >
      {copy ? null : (
        <div className="metro-panorama-slide" data-metro-wrap-layer="">
          {section}
        </div>
      )}
    </div>
  );

  const Heading = `h${headingLevel}` as const;
  const titleCopy = (key: string, original: boolean): ReactElement => (
    <div
      key={key}
      className="metro-panorama-title-copy"
      {...(original ? { "data-metro-title-original": "" } : { "aria-hidden": true })}
    >
      {original ? (
        <Heading id={titleId} className="metro-panorama-title-text">
          {title}
        </Heading>
      ) : (
        <span className="metro-panorama-title-text">{title}</span>
      )}
    </div>
  );

  const rootStyle: MetroStyle = {
    ...style,
    ...(background ? { "--metro-panorama-background": background } : {}),
    "--metro-panorama-background-width": `${backgroundWidth}`,
  };
  const scrollStyle: MetroStyle = { "--metro-panorama-wrap-gap": `${geometry?.gap ?? 0}px` };

  return (
    <div {...props} ref={mergeRefs(root, ref)} style={rootStyle} className={classes("metro-panorama", className)}>
      <div ref={backgroundLayer} className="metro-panorama-background" aria-hidden="true" />
      <div ref={titleLayer} className="metro-panorama-title">
        {titleCopy("before", false)}
        {titleCopy("title", true)}
        {titleCopy("after", false)}
      </div>
      <div
        ref={scroller}
        role="region"
        tabIndex={0}
        {...(ariaLabel ? { "aria-label": ariaLabel } : { "aria-labelledby": titleId })}
        className="metro-panorama-scroller"
        style={scrollStyle}
        onKeyDown={keyDown}
      >
        {copies.leading.map((index, order) => {
          const section = sections[index];
          return section ? slot(section, index, `lead-${order}`, true) : null;
        })}
        {sections.map((section, index) => slot(section, index, section.props.value, false))}
        {copies.trailing.map((index, order) => {
          const section = sections[index];
          return section ? slot(section, index, `trail-${order}`, true) : null;
        })}
      </div>
      <div className="metro-visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
