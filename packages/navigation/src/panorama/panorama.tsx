import {
  classes,
  useControllableState,
  useEvent,
  useMetroDirection,
  usePrefersReducedMotion,
} from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { Children, isValidElement, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, ReactElement, ReactNode } from "react";

import {
  canonicalPosition,
  headerDrift,
  lastRest,
  panoramaGeometry,
  parallaxOffset,
  restRange,
  sectionAt,
  sectionTarget,
  settlePanorama,
  wrapCopies,
  wrapPosition,
} from "../gesture/gesture.js";
import type { PanoramaGeometry, PanoramaSettle } from "../gesture/gesture.js";
import { forwardScroll, isRtl, nestedScrollCanTake, scrollRange, scrollToForward } from "../gesture/scroller.js";
import { useDrag } from "../gesture/use-drag.js";
import { useScrollMotion } from "../gesture/use-scroll-motion.js";
import { createWheelStepper, wheelPixels } from "../gesture/wheel.js";
import { bindWrapLayers, refreshWrapLayers } from "../gesture/wrap-layers.js";

/** The real (not copied) section slots of a panorama scroller. */
const realSlots = ":scope > [data-metro-slot]:not([inert])";

export interface PanoramaSectionProps extends Omit<ComponentPropsWithRef<"div">, "title"> {
  /** Names the section for `value` / `onValueChange` of the panorama. */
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
 * One section of a `Panorama`: an optional header and content that scrolls vertically inside the section (never at
 * the same time with the panorama's horizontal pan).
 */
export function PanoramaSection({
  value,
  header,
  wide = false,
  headingLevel = 2,
  id,
  tabIndex = 0,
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
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a panorama section is a carousel slide group, not a landmark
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
  /** Panorama title: names the app or hub and spans the whole canvas, moving slower than the sections. */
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
  /** Runs with the new section's value once the panorama comes to rest on it. */
  onValueChange?: (value: string) => void;
  /** Wrap from the last section to the first and back (default). Turns off when everything fits on screen. */
  loop?: boolean;
  /** Announced when the section changes: "2 of 4". */
  positionLabel?: (position: number, count: number) => string;
  /** Heading level of the title. */
  headingLevel?: 1 | 2 | 3;
}

/** Layout read from the DOM: the scrollport, each real section slot, the title and the background tile. */
interface Measured {
  readonly viewport: number;
  readonly rtl: boolean;
  readonly widths: readonly number[];
  /** Whether each slot holds a `wide` section, in slot order. */
  readonly wide: readonly boolean[];
  readonly titleWidth: number;
  readonly titlePeriod: number;
  readonly background: number;
}

function defaultPositionLabel(position: number, count: number): string {
  return `${position} of ${count}`;
}

function sameMeasure(previous: Measured, next: Measured): boolean {
  return (
    previous.viewport === next.viewport &&
    previous.rtl === next.rtl &&
    previous.titleWidth === next.titleWidth &&
    previous.titlePeriod === next.titlePeriod &&
    previous.background === next.background &&
    previous.widths.length === next.widths.length &&
    previous.widths.every((width, index) => width === next.widths[index]) &&
    previous.wide.every((wide, index) => wide === next.wide[index])
  );
}

function restProgress(geometry: PanoramaGeometry, index: number, position: number): number {
  const [start, end] = restRange(geometry, index);
  return end > start ? Math.max(0, Math.min(1, (position - start) / (end - start))) : 0;
}

/**
 * A panorama puts sections side by side under one title. Sections move 1:1 with the finger. The title and
 * background move more slowly based on their widths. The next section starts to show at the edge. A flick moves
 * one section. A slow pan snaps to the nearest one. The first and last sections join with no jump in the title or
 * background.
 *
 * Touch and pen use native scrolling with `scroll-snap-stop: always`. The layers follow the scroll position. Mouse
 * drag, wheel, Left and Right (mirrored for right-to-left writing), Home, and End use the same snap rules. With
 * reduced motion, the extra layers stay still.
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
  positionLabel = defaultPositionLabel,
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
  // A provider can change direction with the same child elements and dimensions.
  useMetroDirection();
  const reduced = usePrefersReducedMotion();
  const titleId = useId();
  const scroller = useRef<HTMLElement>(null);
  const titleLayer = useRef<HTMLDivElement>(null);
  const backgroundLayer = useRef<HTMLDivElement>(null);
  const refreshParallax = useRef<(() => void) | null>(null);
  const [measured, setMeasured] = useState<Measured | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const refreshVisuals = useEvent((element: HTMLElement): void => {
    refreshWrapLayers(element);
    refreshParallax.current?.();
  });
  const { target: scrollTarget, cancel: cancelSlide, play: playSlide } = useScrollMotion(scroller, "x", refreshVisuals);
  const destination = useRef<(PanoramaSettle & { value: string; progress: number }) | null>(null);
  const dragging = useRef(false);
  const rest = useRef({ index: selectedIndex, value: values[selectedIndex], progress: 0 });
  const lastSelected = useRef(selected);
  const latest = useRef({ selectedIndex, values });
  useLayoutEffect(() => {
    latest.current = { selectedIndex, values };
  });

  const geometry: PanoramaGeometry | null = useMemo(
    () =>
      measured &&
      panoramaGeometry(
        measured.widths.map((width, index) => ({ width, horizontal: measured.wide[index] ?? false })),
        measured.viewport,
        loop,
      ),
    [measured, loop],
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

  // Measure the viewport, the sections and the title after every commit, because sections can be added, removed,
  // reordered or made wide. The observer catches later size changes, such as content that loads into a section.
  useLayoutEffect(() => {
    const element = scroller.current;
    const titleElement = titleLayer.current;
    if (!element || !titleElement) return;
    const measure = (): void => {
      const slots = Array.from(element.querySelectorAll<HTMLElement>(realSlots));
      const original = titleElement.querySelector<HTMLElement>("[data-metro-title-original]");
      const text = original?.querySelector<HTMLElement>(".metro-panorama-title-text");
      const copy = original?.getBoundingClientRect();
      const glyphs = text?.getBoundingClientRect();
      const rtl = isRtl(element);
      // The title's extent runs from the copy's start edge (including its inset) to the end of the text.
      const titleWidth = copy && glyphs ? (rtl ? copy.right - glyphs.left : glyphs.right - copy.left) : 0;
      const next: Measured = {
        viewport: element.clientWidth,
        rtl,
        widths: slots.map((slot) => slot.getBoundingClientRect().width),
        wide: slots.map((slot) => slot.classList.contains("metro-panorama-slot--wide")),
        titleWidth,
        titlePeriod: copy?.width ?? element.clientWidth,
        background: (backgroundLayer.current?.getBoundingClientRect().width ?? 3 * element.clientWidth) / 3,
      };
      setMeasured((previous) => (previous && sameMeasure(previous, next) ? previous : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(titleElement);
    for (const slot of element.querySelectorAll(realSlots)) observer.observe(slot);
    return () => observer.disconnect();
  });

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

  const rebase = useEvent((element: HTMLElement, position: number): void => {
    const settling = Object.hasOwn(element.dataset, "metroSettling");
    element.dataset["metroSettling"] = "";
    scrollToForward(element, "x", Math.round(copies.lead + position));
    refreshVisuals(element);
    if (!settling) delete element.dataset["metroSettling"];
  });

  const moveTo = useEvent((target: PanoramaSettle): void => {
    const element = scroller.current;
    const targetValue = latest.current.values[target.index];
    if (!element || !geometry || targetValue === undefined) return;
    const { total, wrap } = geometry;
    const finalPosition = wrap ? canonicalPosition(target.position, total) : target.position;
    let wanted = copies.lead + target.position;
    if (wrap && (wanted < 0 || wanted > scrollRange(element, "x"))) {
      // A burst of commands can queue more than one turn. Keep its direction and make room for the final turn.
      const current = forwardScroll(element, "x");
      const delta = wanted - current;
      const distance = Math.abs(delta);
      const travel = distance > total ? distance % total || total : distance;
      const equivalent = wrapPosition(current - copies.lead, total);
      cancelSlide(false);
      element.dataset["metroSettling"] = "";
      rebase(element, equivalent);
      wanted = copies.lead + equivalent + Math.sign(delta) * travel;
    }
    destination.current = {
      ...target,
      position: wanted - copies.lead,
      value: targetValue,
      progress: restProgress(geometry, target.index, finalPosition),
    };
    playSlide(Math.round(wanted), (scrolled, scroll) => {
      if (wrap && finalPosition !== wanted - copies.lead) rebase(scrolled, finalPosition);
      destination.current = null;
      select(target.index, wrap ? finalPosition : scroll - copies.lead);
    });
  });

  // Re-anchor in the real sections after layout changes while snap is disabled, including during first paint.
  const layoutKey =
    geometry && measured
      ? JSON.stringify([geometry.viewport, geometry.wrap, geometry.sections, measured.rtl, values])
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
    rebase(element, position);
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

  // If the caller picks another section during a scroll, change the target. Ignore a repeat of the section already picked.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || !geometry || lastSelected.current === selected) return;
    lastSelected.current = selected;
    const pending = scrollTarget.current === null ? null : destination.current;
    if (pending ? pending.index === selectedIndex : rest.current.index === selectedIndex) return;
    const position = forwardScroll(element, "x") - copies.lead;
    moveTo({ index: selectedIndex, position: sectionTarget(geometry, selectedIndex, position) });
  }, [selected, selectedIndex, geometry, copies.lead, moveTo, scrollTarget, rest]);

  // Only native touch/pen/trackpad scrolling uses scrollend as its completion signal.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || !geometry) return;
    const sign = isRtl(element) ? -1 : 1;
    const limit = scrollRange(element, "x");
    let rebasedAt: number | null = null;
    const recenter = (): void => {
      if (!geometry.wrap || scrollTarget.current !== null || dragging.current) return;
      const current = sign * element.scrollLeft;
      const reserve = geometry.viewport * 1.5;
      if (current > reserve && current < limit - reserve) return;
      const position = current - copies.lead;
      const equivalent = canonicalPosition(position, geometry.total);
      if (equivalent === position) return;
      // Make room for the next gesture before the browser applies its delta to the outermost copy.
      rebase(element, equivalent);
      rebasedAt = sign * element.scrollLeft;
    };
    const pointerDown = (event: PointerEvent): void => {
      if (event.isPrimary && (event.pointerType === "touch" || event.pointerType === "pen")) recenter();
    };
    const wheel = (event: WheelEvent): void => {
      if (!event.ctrlKey && Math.abs(event.deltaX) > Math.abs(event.deltaY)) recenter();
    };
    const scroll = (): void => {
      if (rebasedAt !== null && sign * element.scrollLeft !== rebasedAt) rebasedAt = null;
    };
    const scrollEnd = (event: Event): void => {
      if (event.target !== element || scrollTarget.current !== null || dragging.current) return;
      // WebKit can deliver scrollend for the resized viewport before ResizeObserver updates the geometry.
      if (element.clientWidth !== geometry.viewport) return;
      const current = sign * element.scrollLeft;
      if (current === rebasedAt) return;
      const position = current - copies.lead;
      const canonical = geometry.wrap ? canonicalPosition(position, geometry.total, 1) : position;
      const last = lastRest(geometry);
      let index = sectionAt(geometry, canonical + 0.5);
      if (!geometry.wrap && last > 0 && canonical >= last - 1) {
        const { index: restIndex, progress } = rest.current;
        const [start, end] = restRange(geometry, restIndex);
        const settledPosition = start + (end - start) * progress;
        // Multiple sections can share the clamped final offset.
        index = Math.abs(canonical - settledPosition) <= 1 ? restIndex : geometry.sections.length - 1;
      }
      const [start, end] = restRange(geometry, index);
      // A wheel gesture taking over programmatic motion can finish before native snapping is reapplied.
      if (canonical < start - 1 || canonical > end + 1) {
        moveTo(settlePanorama({ geometry, position, velocity: 0, from: index }));
        return;
      }
      if (canonical !== position) rebase(element, canonical);
      select(index, canonical);
    };
    element.addEventListener("pointerdown", pointerDown);
    element.addEventListener("wheel", wheel, { passive: true });
    element.addEventListener("scroll", scroll, { passive: true });
    element.addEventListener("scrollend", scrollEnd);
    return () => {
      element.removeEventListener("pointerdown", pointerDown);
      element.removeEventListener("wheel", wheel);
      element.removeEventListener("scroll", scroll);
      element.removeEventListener("scrollend", scrollEnd);
    };
  }, [geometry, copies.lead, moveTo, rebase, select, scrollTarget, rest]);

  // Parallax: background, title and wide-section headers follow the same scroll position.
  useLayoutEffect(() => {
    const element = scroller.current;
    const titleElement = titleLayer.current;
    const backgroundElement = backgroundLayer.current;
    if (!element || !titleElement || !backgroundElement || !geometry || !measured) return;
    const sign = isRtl(element) ? 1 : -1;
    const titleLayerModel = { width: measured.titleWidth, period: measured.titlePeriod };
    const backgroundModel = { width: measured.background, period: measured.background };
    const headers = geometry.sections.flatMap((section, index) => {
      if (!section.wide || reduced) return [];
      const header = element.querySelector<HTMLElement>(
        `:scope > [data-metro-slot="${index}"]:not([inert]) .metro-panorama-section-header`,
      );
      return header ? [{ header, index }] : [];
    });
    const translate = (layer: HTMLElement, position: number): void => {
      layer.style.translate = `${position * sign}px 0px`;
    };
    let previous: number | undefined;
    const update = (): void => {
      const position = -sign * element.scrollLeft - copies.lead;
      if (position === previous) return;
      previous = position;
      // The title and background only need one period of travel, even on the outer snap slots.
      translate(
        titleElement,
        measured.titlePeriod + (reduced ? 0 : parallaxOffset(titleLayerModel, geometry, position)),
      );
      translate(
        backgroundElement,
        measured.background + (reduced ? 0 : parallaxOffset(backgroundModel, geometry, position)),
      );
      for (const { header, index } of headers) translate(header, -headerDrift(geometry, index, position));
    };
    refreshParallax.current = update;
    element.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      refreshParallax.current = null;
      element.removeEventListener("scroll", update);
      for (const { header } of headers) header.style.removeProperty("translate");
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
  const dragStart = useRef({ position: 0, index: 0, sign: -1 });
  useDrag(scroller, {
    axis: "x",
    disabled: !geometry,
    onStart: () => {
      const element = scroller.current;
      if (!element || !geometry || scrollRange(element, "x") === 0) return false;
      cancelSlide(false);
      destination.current = null;
      const position = forwardScroll(element, "x");
      const offset = position - copies.lead;
      const [start, end] = restRange(geometry, rest.current.index);
      const canonical = geometry.wrap ? canonicalPosition(offset, geometry.total, 1) : offset;
      const from = canonical >= start - 1 && canonical <= end + 1 ? rest.current.index : sectionAt(geometry, offset);
      const index = settlePanorama({ geometry, position: offset, velocity: 0, from }).index;
      dragStart.current = { position, index, sign: isRtl(element) ? 1 : -1 };
      element.dataset["metroSettling"] = "";
      dragging.current = true;
      return true;
    },
    onMove: (delta) => {
      const element = scroller.current;
      if (!element || !dragging.current) return;
      const { position, sign } = dragStart.current;
      element.scrollTo({ left: -sign * (position + sign * delta), behavior: "instant" });
      refreshVisuals(element);
    },
    onEnd: (delta, velocity) => {
      const element = scroller.current;
      if (!dragging.current) return;
      dragging.current = false;
      if (!element || !geometry) return;
      const { position, index, sign } = dragStart.current;
      moveTo(
        settlePanorama({
          geometry,
          position: position + sign * delta - copies.lead,
          velocity: sign * velocity,
          from: index,
          origin: position - copies.lead,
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
      if (event.defaultPrevented || event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      if (scrollRange(element, "x") === 0) return;
      if (nestedScrollCanTake(event.target, element, event.deltaY)) return;
      event.preventDefault();
      const direction = stepper.push(wheelPixels(event.deltaY, event.deltaMode, element.clientWidth), event.timeStamp);
      if (direction) step(direction);
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [step]);

  const keyDown = (event: KeyboardEvent<HTMLElement>): void => {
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
      {...(original ? { "data-metro-title-original": "" } : { inert: true, "aria-hidden": true })}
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
    <div {...props} ref={ref} style={rootStyle} className={classes("metro-panorama", className)}>
      <div ref={backgroundLayer} className="metro-panorama-background" aria-hidden="true" />
      <div ref={titleLayer} className="metro-panorama-title">
        {titleCopy("before", false)}
        {titleCopy("title", true)}
        {titleCopy("after", false)}
      </div>
      <section
        ref={scroller}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the canvas takes the arrow, Home and End keys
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
      </section>
      <div className="metro-visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
