import { useEvent, usePrefersReducedMotion } from "@nmnmcc/metro-core";
import { curves, startMotion, useMotionChange } from "@nmnmcc/metro-motion";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { RefObject } from "react";

import type { PhoneTile } from "../content/phone-tile.js";
import type { FormFactor, TileContent, TileLayout, TileSize } from "../content/tile-content.js";
import type { TileScheduler } from "../scheduler/scheduler.js";

/** Tile motion timings (ms). */
export const tileMotion: {
  readonly slide: number;
  readonly flip: number;
  readonly cycle: number;
  readonly desktopDwell: readonly [number, number];
  readonly phoneDwell: readonly [number, number];
  readonly cycleDwell: readonly [number, number];
  readonly mosaicDwell: readonly [number, number];
} = {
  /** Peek and update slide on the desktop: a long decelerating glide. */
  slide: 2000,
  /** Flip on the phone (cubic ease-out). */
  flip: 850,
  /** Cycle tile photo change. */
  cycle: 1000,
  /** Desktop dwell between peeks and queue steps (random in range so tiles do not move in step). */
  desktopDwell: [5000, 8000],
  /** Phone dwell between flips. */
  phoneDwell: [5000, 10000],
  /** Phone dwell between cycle photos. */
  cycleDwell: [4000, 6000],
  /** Phone mosaic block flips. */
  mosaicDwell: [1500, 3000],
};

const cubicOut = "cubic-bezier(0.215, 0.61, 0.355, 1)";
const cubicIn = "cubic-bezier(0.55, 0.055, 0.675, 0.19)";

/** Dwell between automatic steps, in ms: a fixed value or a random range. */
export type TileInterval = number | readonly [number, number];

/** A dwell in ms: the fixed value, or a random one in the range. */
export function pickInterval(interval: TileInterval, random: () => number): number {
  if (typeof interval === "number") return interval;
  const [min, max] = interval;
  return Math.round(min + random() * Math.max(0, max - min));
}

/**
 * Whether automatic tile motion should run: not paused, not hovered or focused (the content under the user must
 * hold still and its accessible name stable), on screen, in a visible document, and permitted by reduced motion.
 */
export function useMotionAllowed(element: HTMLElement | null, paused: boolean): boolean {
  const reduced = usePrefersReducedMotion();
  const [visibleElement, setVisibleElement] = useState<HTMLElement | null>(null);
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!element) return () => {};
      const document = element.ownerDocument;
      const events = ["pointerenter", "pointerleave", "focus", "blur"];
      for (const event of events) element.addEventListener(event, onChange);
      document.addEventListener("visibilitychange", onChange);
      return () => {
        for (const event of events) element.removeEventListener(event, onChange);
        document.removeEventListener("visibilitychange", onChange);
      };
    },
    [element],
  );
  const getSnapshot = useCallback((): boolean => {
    if (!element) return false;
    const document = element.ownerDocument;
    const canHover = document.defaultView?.matchMedia("(any-hover: hover)").matches;
    return (
      document.visibilityState !== "hidden" &&
      !element.contains(document.activeElement) &&
      !(canHover && element.matches(":hover"))
    );
  }, [element]);
  const idle = useSyncExternalStore(subscribe, getSnapshot, () => false);
  const Observer = element?.ownerDocument.defaultView?.IntersectionObserver;
  useEffect(() => {
    if (!element || !Observer) return;
    const observer = new Observer(([entry]) => setVisibleElement(entry?.isIntersecting ? element : null));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, Observer]);
  return idle && (!Observer || visibleElement === element) && !paused && !reduced;
}

/**
 * Calls `step` after a dwell. The next dwell starts after the new face commits or motion is resumed.
 */
export function useTileTimer(
  scheduler: TileScheduler,
  active: boolean,
  interval: TileInterval,
  step: () => void,
  resetKey: unknown,
): void {
  const advance = useEvent((key: unknown) => {
    if (active && Object.is(key, resetKey)) step();
  });
  const [min, max] = typeof interval === "number" ? [interval, interval] : interval;
  useEffect(() => {
    if (!active) return;
    return scheduler.schedule(
      () => advance(resetKey),
      pickInterval(min === max ? min : [min, max], () => scheduler.random()),
    );
  }, [scheduler, active, min, max, advance, resetKey]);
}

/** One thing a live tile can show: an update, a phone tile, or the default face. */
export interface TileItem {
  readonly key: string;
  readonly content?: TileContent;
  readonly layout?: TileLayout;
  readonly phoneTile?: PhoneTile;
  readonly private?: boolean;
}

/** Which face of a peek or flip shows. */
export type TileSide = "front" | "back";

/** A face on the tile's stage. */
export interface TileLayer {
  readonly item: TileItem;
  readonly side: TileSide;
  readonly cycleIndex: number;
  readonly cells: readonly number[];
}

/** What `useTileFaces` animates. */
export interface TileFacesOptions {
  readonly current: TileItem;
  readonly side: TileSide;
  readonly size: TileSize;
  readonly formFactor: FormFactor;
  readonly publicSurface: boolean;
  /** The target is a link; a change between link and button drops outgoing faces. */
  readonly asLink: boolean;
  readonly motionAllowed: boolean;
  /** Explicit pause applies to incoming data as well as automatic steps. */
  readonly transitionsPaused: boolean;
  /** Steps a phone cycle tile has taken, and how many photos it has. */
  readonly cycleIndex: number;
  readonly cycleCount: number;
  /** The phone mosaic cell that last changed; each step gets a new revision. */
  readonly mosaic: { readonly cells: readonly number[]; readonly changed: number; readonly revision: number };
}

/** The faces a live tile draws, and the stage element that holds them. */
export interface TileFaces {
  readonly stage: RefObject<HTMLSpanElement | null>;
  readonly current: TileLayer;
  /** Faces still playing their exit. */
  readonly leaving: readonly TileLayer[];
}

/**
 * Moves a live tile between faces. A new update slides in from below on the desktop (2 s, decelerating) and flips
 * in on the phone (the old face turns away over 425 ms, then the new one turns in). Each outgoing face stays until
 * its own exit ends, even when another update arrives first. A peek slides half the tile up on the desktop and
 * flips on the phone; a cycle tile slides to its next photo; a mosaic cell flips to a new photo.
 */
export function useTileFaces({
  current,
  side,
  size,
  formFactor,
  publicSurface,
  asLink,
  motionAllowed,
  transitionsPaused,
  cycleIndex,
  cycleCount,
  mosaic,
}: TileFacesOptions): TileFaces {
  const stage = useRef<HTMLSpanElement>(null);
  const canTransition = !transitionsPaused && (current.content !== undefined || current.phoneTile !== undefined);
  const geometry = `${formFactor}:${size}`;
  const [layers, setLayers] = useState<{
    current: TileLayer;
    leaving: readonly TileLayer[];
    publicSurface: boolean;
    asLink: boolean;
    geometry: string;
  }>({
    current: { item: current, side, cycleIndex, cells: mosaic.cells },
    leaving: [],
    publicSurface,
    asLink,
    geometry,
  });
  if (
    layers.current.item !== current ||
    layers.current.side !== side ||
    layers.current.cycleIndex !== cycleIndex ||
    layers.current.cells !== mosaic.cells ||
    layers.publicSurface !== publicSurface ||
    layers.asLink !== asLink ||
    layers.geometry !== geometry ||
    (!canTransition && layers.leaving.length > 0)
  ) {
    const retain = canTransition && layers.asLink === asLink && layers.geometry === geometry;
    const kept = retain
      ? layers.leaving.filter(({ item }) => item.key !== current.key && !(publicSurface && item.private))
      : [];
    const previous = layers.current.item;
    const leaving =
      retain && previous.key !== current.key && !(publicSurface && previous.private) ? [...kept, layers.current] : kept;
    setLayers({
      current: { item: current, side, cycleIndex, cells: mosaic.cells },
      leaving,
      publicSurface,
      asLink,
      geometry,
    });
  }

  const exits = useRef(new Map<string, ReturnType<typeof startMotion>>());
  const enter = useRef<ReturnType<typeof startMotion> | null>(null);
  const played = useRef<{ host: HTMLSpanElement; key: string; geometry: string } | null>(null);
  useLayoutEffect(() => {
    const host = stage.current;
    const next = current.key;
    if (!host) return;
    const previous = played.current;
    played.current = { host, key: next, geometry };
    if (!canTransition || previous?.host !== host || previous.geometry !== geometry) {
      enter.current?.cancel();
      enter.current = null;
      for (const motion of exits.current.values()) motion.cancel();
      exits.current.clear();
      return;
    }
    let removedExit = false;
    for (const [key, motion] of exits.current) {
      if (key === next || layers.leaving.some(({ item }) => item.key === key)) continue;
      motion.cancel();
      exits.current.delete(key);
      removedExit = true;
    }
    if (previous.key === next) {
      if (removedExit) enter.current?.cancel();
      return;
    }
    const outgoing = layers.leaving.find(({ item }) => item.key === previous.key)?.item;
    const leaving = outgoing ? host.querySelector<HTMLElement>(`[data-face="${CSS.escape(outgoing.key)}"]`) : null;
    const incoming = host.querySelector<HTMLElement>('[data-layer="incoming"]');
    const phone = formFactor === "phone";
    const out = phone ? { transform: "rotateX(90deg)" } : { translate: "0 -100%" };
    const visible = phone ? { transform: "rotateX(0deg)" } : { translate: "0 0" };
    const from = phone ? { transform: "rotateX(-90deg)" } : { translate: "0 100%" };
    const beforeEnter = enter.current;
    const previousExit = exits.current.get(next);
    if (outgoing && leaving) {
      const motion = startMotion(leaving, [visible, out], {
        duration: phone ? tileMotion.flip / 2 : tileMotion.slide,
        easing: phone ? cubicIn : curves.decelerate,
        fill: "forwards",
      });
      exits.current.set(outgoing.key, motion);
      void (async () => {
        const finished = await motion.finished;
        if (!finished || exits.current.get(outgoing.key) !== motion) return;
        exits.current.delete(outgoing.key);
        setLayers((value) => ({ ...value, leaving: value.leaving.filter(({ item }) => item.key !== outgoing.key) }));
      })();
    }
    if (leaving && incoming) {
      enter.current = startMotion(incoming, [from, visible], {
        duration: phone ? tileMotion.flip / 2 : tileMotion.slide,
        delay: phone ? tileMotion.flip / 2 : 0,
        easing: phone ? cubicOut : curves.decelerate,
        fill: "backwards",
      });
    }
    beforeEnter?.cancel();
    previousExit?.cancel();
    exits.current.delete(next);
  }, [canTransition, current.key, formFactor, geometry, layers.leaving]);
  useLayoutEffect(
    () => () => {
      enter.current?.cancel();
      for (const motion of exits.current.values()) motion.cancel();
      exits.current.clear();
    },
    [],
  );

  // The face subtrees can change when an update replaces their content, so find them after each commit.
  const peekRef = useRef<HTMLElement>(null);
  const cycleRef = useRef<HTMLElement>(null);
  const mosaicRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const incoming = motionAllowed ? stage.current?.querySelector('[data-layer="incoming"]') : null;
    peekRef.current = incoming?.querySelector<HTMLElement>(".metro-tile-peek, .metro-tile-flip") ?? null;
    cycleRef.current = incoming?.querySelector<HTMLElement>(".metro-tile-cycle") ?? null;
    mosaicRef.current =
      incoming?.querySelector<HTMLElement>(`.metro-tile-mosaic-cell[data-cell="${mosaic.changed}"]`) ?? null;
  });
  const layout = current.phoneTile?.style ?? current.layout?.layout;
  const face = useMemo(() => ({ key: current.key, side, geometry, layout }), [current.key, side, geometry, layout]);
  useMotionChange(peekRef, face, (element, next, previous) => {
    if (
      previous.key !== next.key ||
      previous.geometry !== next.geometry ||
      previous.layout !== next.layout ||
      previous.side === next.side
    )
      return;
    const back = next.side === "back";
    return formFactor === "phone" || current.phoneTile?.style === "flip"
      ? startMotion(
          element,
          [{ transform: `rotateX(${back ? 0 : 180}deg)` }, { transform: `rotateX(${back ? 180 : 360}deg)` }],
          { duration: tileMotion.flip, easing: cubicOut },
        )
      : startMotion(element, [{ translate: back ? "0 0" : "0 -50%" }, { translate: back ? "0 -50%" : "0 0" }], {
          duration: tileMotion.slide,
          easing: curves.decelerate,
        });
  });
  const cycle = useMemo(
    () => ({ key: current.key, geometry, index: cycleIndex, count: cycleCount }),
    [current.key, geometry, cycleIndex, cycleCount],
  );
  useMotionChange(cycleRef, cycle, (element, next, previous) => {
    if (
      next.key !== previous.key ||
      next.geometry !== previous.geometry ||
      next.count !== previous.count ||
      next.count < 2 ||
      next.index === previous.index
    )
      return;
    const from = previous.index % next.count;
    return startMotion(element, [{ translate: `0 ${-from * 100}%` }, { translate: `0 ${-(from + 1) * 100}%` }], {
      duration: tileMotion.cycle,
      easing: curves.exponentialOut,
    });
  });
  useMotionChange(mosaicRef, mosaic.revision, (element) =>
    startMotion(element, [{ transform: "rotateX(90deg)" }, { transform: "rotateX(0deg)" }], {
      duration: 400,
      easing: cubicOut,
    }),
  );

  return { stage, current: layers.current, leaving: layers.leaving };
}
