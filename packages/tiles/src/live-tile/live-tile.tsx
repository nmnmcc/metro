import { classes, contrast, mergeRefs, parseHex, useMetroPlatform } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { curves, startMotion, useMotionChange, useTilt } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { Badge, badgeLabel } from "../badge/badge.js";
import type { BadgeLabels } from "../badge/badge.js";
import type { BadgeContent } from "../badge/badge-content.js";
import { opaqueTileColor, phoneTileCount, phoneTileSummary } from "../content/phone-tile.js";
import type { PhoneTile } from "../content/phone-tile.js";
import { isPeekLayout, layoutForSize, layoutSummary, resolveBranding } from "../content/tile-content.js";
import type { TileBranding, TileContent, TileLayout, TileSize } from "../content/tile-content.js";
import { systemScheduler } from "../scheduler/scheduler.js";
import type { TileScheduler } from "../scheduler/scheduler.js";
import { PhoneFace } from "./phone-face.js";
import { TileFace } from "./tile-face.js";
import { visibleTileNotifications } from "./tile-queue.js";
import type { TileQueueState } from "./tile-queue.js";
import { useMotionAllowed, useTileTimer } from "./use-tile-motion.js";
import type { TileInterval } from "./use-tile-motion.js";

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

export interface LiveTileProps extends Omit<ComponentPropsWithRef<"a">, "children" | "content"> {
  /** App or destination name: the tile's accessible name and its `name` branding. */
  name: string;
  /** Shorter name for the branding corner. */
  shortName?: string;
  /** Default: `medium`. The phone has no large tile and shows it wide. */
  size?: TileSize;
  /** Default face: a logo image per size (or one for all), drawn over the tile color. */
  logo?: string | Partial<Record<TileSize, string>>;
  /** Small logo for `logo` branding (desktop). Defaults to the small or medium logo. */
  brandLogo?: string;
  /** Show the name on the default face (all sizes but small, or the listed ones). Default `true`. */
  showName?: boolean | readonly TileSize[];
  /** Tile color (`#rrggbb`). Default: the accent. Text color is picked for at least 4.5:1. */
  background?: string;
  /** A single update to show (use `queue` for a cycling queue with expiry). */
  content?: TileContent;
  /** Updates from `useTileQueue`. */
  queue?: TileQueueState;
  /** A phone flip, cycle or iconic tile (takes precedence over `content` and `queue`). */
  phoneTile?: PhoneTile;
  badge?: BadgeContent | null;
  /** Accessible descriptions for the badge and phone count. */
  badgeLabels?: BadgeLabels;
  /** Hide private updates (lock screen, shared screen). */
  publicSurface?: boolean;
  /** Stop automatic peeks, cycling and flips. Motion also stops while hovered, focused or off screen. */
  paused?: boolean;
  /** Override the dwell between automatic steps (ms, or a random [min, max] range). */
  interval?: TileInterval;
  /** Announce new updates politely to screen readers (default `false`; cycling is never announced). */
  announce?: boolean;
  /** Tilt when pressed (default `true`). */
  tilt?: boolean;
  /** Time source for motion and expiry; inject a manual scheduler in tests. */
  scheduler?: TileScheduler;
}

interface Item {
  readonly key: string;
  readonly content?: TileContent;
  readonly layout?: TileLayout;
  readonly phoneTile?: PhoneTile;
  readonly private?: boolean;
}

type Side = "front" | "back";

interface Layer {
  readonly item: Item;
  readonly side: Side;
}

const sizeList: readonly TileSize[] = ["small", "medium", "wide", "large"];

function foregroundFor(background: string | undefined): string | undefined {
  if (!background) return undefined;
  try {
    const fill = parseHex(background);
    return contrast(parseHex("#ffffff"), fill) >= contrast(parseHex("#000000"), fill) ? "#ffffff" : "#000000";
  } catch {
    return undefined;
  }
}

function logoFor(logo: LiveTileProps["logo"], size: TileSize): string | undefined {
  if (typeof logo === "string" || logo === undefined) return logo;
  return logo[size] ?? (size === "large" ? logo.wide : undefined) ?? logo.medium ?? logo.small;
}

/**
 * Live tile: a Start tile that shows the app's latest content. One target (link with `href`, else button) whose
 * accessible name summarizes what is visible. Sizes small / medium / wide / large (desktop) and small / medium /
 * wide (phone). Content comes from typed layouts; peek layouts slide between faces on the desktop and flip on the
 * phone; a queue cycles through up to five updates, each entering with the tile update slide (desktop) or a flip
 * (phone); the phone flip, cycle and iconic styles are supported. Motion pauses while hovered, focused, off screen
 * or `paused`, and follows reduced-motion settings. Without content the tile shows its default logo face.
 */
export function LiveTile({
  name,
  shortName,
  size: requestedSize = "medium",
  logo,
  brandLogo,
  showName = true,
  background,
  content,
  queue,
  phoneTile,
  badge,
  badgeLabels,
  publicSurface = false,
  paused = false,
  interval,
  announce = false,
  tilt = true,
  scheduler = systemScheduler,
  className,
  style,
  ref,
  href,
  lang,
  "aria-label": ariaLabel,
  ...props
}: LiveTileProps): ReactElement {
  const formFactor = useMetroPlatform();
  const size: TileSize = formFactor === "phone" && requestedSize === "large" ? "wide" : requestedSize;
  const phoneSize = size === "large" ? "wide" : size;
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const tiltRef = useTilt<HTMLElement>({ disabled: !tilt });
  const refs = useMemo(() => mergeRefs<HTMLElement>(setRoot, tiltRef, ref as never), [tiltRef, ref]);
  const motionAllowed = useMotionAllowed(root, paused);

  // What the tile can show, newest first; the default face when nothing applies.
  const items: readonly Item[] = useMemo(() => {
    if (phoneTile) return [{ key: "phone", phoneTile }];
    const list: Item[] = [];
    if (queue) {
      for (const entry of visibleTileNotifications(queue, size, { formFactor, publicSurface })) {
        list.push({
          key: entry.key,
          content: entry.content,
          layout: layoutForSize(entry.content, size, formFactor) as TileLayout,
          private: entry.private,
        });
      }
    } else if (content) {
      const layout = layoutForSize(content, size, formFactor);
      if (layout) list.push({ key: "content", content, layout });
    }
    return list.length ? list : [{ key: "default" }];
  }, [phoneTile, queue, content, size, formFactor, publicSurface]);

  // Position in the queue and face; a new update jumps to the front.
  const newest = items[0]?.key ?? "default";
  const [position, setPosition] = useState({ key: newest, side: "front" as Side });
  const [seenNewest, setSeenNewest] = useState(newest);
  if (newest !== seenNewest) {
    setSeenNewest(newest);
    setPosition({ key: newest, side: "front" });
  }
  const current = items.find((item) => item.key === position.key) ?? (items[0] as Item);
  const side = current.key === position.key ? position.side : "front";
  const [cycleIndex, setCycleIndex] = useState(0);

  const cycleCount = phoneTile?.style === "cycle" && phoneSize !== "small" ? phoneTile.images.length : 0;
  const flips = phoneTile?.style === "flip" && phoneSize !== "small";
  const peek = !!current.layout && isPeekLayout(current.layout);
  const hasSteps = flips || cycleCount > 1 || peek || items.length > 1;

  const step = (): void => {
    if (phoneTile) {
      if (flips) setPosition((previous) => ({ ...previous, side: previous.side === "front" ? "back" : "front" }));
      else if (cycleCount > 1) setCycleIndex((index) => index + 1);
      return;
    }
    if (peek && side === "front") {
      setPosition({ key: current.key, side: "back" });
      return;
    }
    if (items.length > 1) {
      const index = items.findIndex((item) => item.key === current.key);
      setPosition({ key: (items[(index + 1) % items.length] as Item).key, side: "front" });
    } else if (side === "back") {
      setPosition({ key: current.key, side: "front" });
    }
  };
  const dwell: TileInterval =
    interval ??
    (phoneTile?.style === "cycle"
      ? tileMotion.cycleDwell
      : formFactor === "phone"
        ? tileMotion.phoneDwell
        : tileMotion.desktopDwell);
  useTileTimer(scheduler, motionAllowed && hasSteps, dwell, step, `${current.key}:${side}:${cycleIndex}`);

  // Phone mosaic for image collections: one block at a time flips to another photo.
  const collection =
    formFactor === "phone" &&
    current.layout &&
    (current.layout.layout === "image-collection" || current.layout.layout === "peek-collection")
      ? current.layout.images
      : undefined;
  const [mosaic, setMosaic] = useState<{ cells: readonly number[]; changed: number; revision: number }>({
    cells: Array.from({ length: 18 }, (_, index) => index),
    changed: -1,
    revision: 0,
  });
  useTileTimer(
    scheduler,
    motionAllowed && !!collection && collection.length > 1 && side === "front",
    tileMotion.mosaicDwell,
    () => {
      if (!collection) return;
      setMosaic((previous) => {
        const cell = Math.floor(scheduler.random() * previous.cells.length);
        const cells = [...previous.cells];
        cells[cell] =
          ((cells[cell] ?? 0) + 1 + Math.floor(scheduler.random() * (collection.length - 1))) % collection.length;
        return { cells, changed: cell, revision: previous.revision + 1 };
      });
    },
    `${current.key}:${mosaic.revision}`,
  );

  // Keep each outgoing face until its own exit completes, even if another update arrives first.
  const stage = useRef<HTMLSpanElement>(null);
  const asLink = href !== undefined;
  const [layers, setLayers] = useState<{ current: Layer; leaving: Layer[]; publicSurface: boolean; asLink: boolean }>({
    current: { item: current, side },
    leaving: [],
    publicSurface,
    asLink,
  });
  if (
    layers.current.item !== current ||
    layers.current.side !== side ||
    layers.publicSurface !== publicSurface ||
    layers.asLink !== asLink
  ) {
    const sameTarget = layers.asLink === asLink;
    const leaving = sameTarget
      ? layers.leaving.filter(({ item }) => item.key !== current.key && !(publicSurface && item.private))
      : [];
    const previous = layers.current.item;
    if (sameTarget && previous.key !== current.key && !(publicSurface && previous.private))
      leaving.push(layers.current);
    setLayers({ current: { item: current, side }, leaving, publicSurface, asLink });
  }
  const exits = useRef(new Map<string, ReturnType<typeof startMotion>>());
  const enter = useRef<ReturnType<typeof startMotion> | null>(null);
  const played = useRef<{ host: HTMLSpanElement; key: string } | null>(null);
  useLayoutEffect(() => {
    const layerHost = stage.current;
    const next = current.key;
    if (!layerHost) return;
    const previous = played.current;
    played.current = { host: layerHost, key: next };
    if (previous?.host !== layerHost) {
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
    const leaving = outgoing ? layerHost.querySelector<HTMLElement>(`[data-face="${CSS.escape(outgoing.key)}"]`) : null;
    const incoming = layerHost.querySelector<HTMLElement>('[data-layer="incoming"]');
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
  }, [current.key, formFactor, layers.leaving]);
  useLayoutEffect(
    () => () => {
      enter.current?.cancel();
      for (const motion of exits.current.values()) motion.cancel();
      exits.current.clear();
    },
    [],
  );

  // The face subtrees can change when a notification replaces their content.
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
  const face = useMemo(() => ({ key: current.key, side }), [current.key, side]);
  useMotionChange(peekRef, face, (element, next, previous) => {
    if (previous.key !== next.key || previous.side === next.side) return;
    const back = next.side === "back";
    return formFactor === "phone"
      ? startMotion(
          element,
          [{ transform: `rotateX(${back ? 0 : 180}deg)` }, { transform: `rotateX(${back ? 180 : 360}deg)` }],
          {
            duration: tileMotion.flip,
            easing: cubicOut,
          },
        )
      : startMotion(element, [{ translate: back ? "0 0" : "0 -50%" }, { translate: back ? "0 -50%" : "0 0" }], {
          duration: tileMotion.slide,
          easing: curves.decelerate,
        });
  });
  useMotionChange(cycleRef, cycleIndex, (element, next, previous) => {
    if (cycleCount < 2 || previous === next) return;
    const from = previous % cycleCount;
    return startMotion(element, [{ translate: `0 ${-from * 100}%` }, { translate: `0 ${-(from + 1) * 100}%` }], {
      duration: tileMotion.cycle,
      easing: curves.exponentialOut,
    });
  });
  useMotionChange(mosaicRef, mosaic, (element) =>
    startMotion(element, [{ transform: "rotateX(90deg)" }, { transform: "rotateX(0deg)" }], {
      duration: 400,
      easing: cubicOut,
    }),
  );

  // Branding and colors.
  const iconic = phoneTile?.style === "iconic" ? opaqueTileColor(phoneTile.background) : undefined;
  const fill = iconic ?? opaqueTileColor(background);
  const foreground = foregroundFor(fill);
  const nameShown = showName === true || (Array.isArray(showName) && showName.includes(size));
  const branding: TileBranding =
    phoneTile || size === "small"
      ? "none"
      : current.content
        ? resolveBranding(current.content, size, formFactor)
        : nameShown
          ? "name"
          : "none";
  const brandImage = brandLogo ?? logoFor(logo, "small");
  const formatCount = (count: number): string =>
    new Intl.NumberFormat(lang === "" ? undefined : lang, { useGrouping: false }).format(count);

  // Accessible name: name, visible content, badge.
  const summary = phoneTile
    ? phoneTileSummary(phoneTile, phoneSize, { side, cycleIndex })
    : current.layout
      ? layoutSummary(current.layout, { side, formFactor })
      : "";
  const phoneCount = phoneTile ? phoneTileCount(phoneTile.count) : 0;
  const status = phoneTile
    ? phoneCount > 0
      ? badgeLabel({ kind: "number", value: phoneCount }, formFactor, badgeLabels, lang)
      : ""
    : badgeLabel(badge, formFactor, badgeLabels, lang);
  // Polite announcement of new updates only.
  const [announcement, setAnnouncement] = useState({ key: newest, text: "", lang: undefined as string | undefined });
  if (announce && announcement.key !== newest) {
    const item = items[0];
    setAnnouncement({
      key: newest,
      text: item?.layout ? `${name}: ${layoutSummary(item.layout)}` : "",
      lang: item?.content?.lang,
    });
  }

  const iconLayout = current.layout?.layout === "icon" || current.layout?.layout === "icon-text";
  const layer = ({ item, side: layerSide }: Layer, which: "incoming" | "outgoing"): ReactNode => (
    <span
      key={item.key}
      data-face={item.key}
      className="metro-live-tile-layer"
      data-layer={which}
      data-side={layerSide}
      {...(item.content?.lang ? { lang: item.content.lang } : {})}
    >
      {item.phoneTile ? (
        <PhoneFace tile={item.phoneTile} size={phoneSize} cycleIndex={cycleIndex} formatCount={formatCount} />
      ) : item.layout ? (
        <TileFace
          layout={item.layout}
          size={size}
          formFactor={formFactor}
          mosaic={mosaic.cells}
          {...(iconLayout
            ? {
                iconBadge: (
                  <Badge badge={badge} decorative animate={false} className="metro-tile-icon-badge" lang={lang} />
                ),
              }
            : {})}
        />
      ) : (
        <span className="metro-tile-face metro-tile-face--default">
          {logoFor(logo, size) && (
            <img className="metro-tile-image metro-tile-logo" src={logoFor(logo, size)} alt="" draggable={false} />
          )}
        </span>
      )}
    </span>
  );

  const overImage = phoneTile
    ? phoneTile.style === "cycle" ||
      (phoneTile.style === "flip" &&
        !!(side === "back"
          ? phoneSize === "wide"
            ? (phoneTile.wideBack?.image ?? phoneTile.back?.image)
            : phoneTile.back?.image
          : phoneSize === "small"
            ? phoneTile.smallImage
            : phoneSize === "wide"
              ? (phoneTile.wideImage ?? phoneTile.image)
              : phoneTile.image))
    : current.layout !== undefined &&
      (current.layout.layout === "image" ||
        (current.layout.layout === "image-collection" && !("caption" in current.layout && current.layout.caption)) ||
        ((current.layout.layout === "peek-image" || current.layout.layout === "peek-collection") && side === "front"));
  const tileStyle: MetroStyle = {
    ...(fill ? { "--metro-tile-background": fill } : {}),
    ...(foreground ? { "--metro-tile-foreground": foreground } : {}),
    ...style,
  };
  const shared = {
    ...props,
    ...(lang === undefined ? {} : { lang }),
    ref: refs,
    ...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel }),
    style: tileStyle,
    "data-size": size,
    "data-form-factor": formFactor,
    "data-side": side,
    "data-branding": branding,
    "data-style": phoneTile?.style,
    "data-layout": current.layout?.layout ?? (phoneTile ? undefined : "default"),
    "data-cycle": cycleCount > 1 ? cycleIndex % cycleCount : undefined,
    "data-over-image": overImage ? "" : undefined,
    className: classes("metro-live-tile", className),
  };
  // The name comes from hidden text rather than aria-label, so it never disagrees with the visible content.
  const children = (
    <>
      {ariaLabel === undefined && (
        <span className="metro-visually-hidden">
          {name}
          {summary && <span lang={current.content?.lang}>{`, ${summary}`}</span>}
          {status && `, ${status}`}
        </span>
      )}
      <span ref={stage} className="metro-live-tile-stage" aria-hidden="true">
        {layers.leaving.map((outgoing) => layer(outgoing, "outgoing"))}
        {layer(layers.current, "incoming")}
      </span>
      {branding === "logo" && formFactor === "desktop" && brandImage && (
        <img className="metro-live-tile-brand-logo" src={brandImage} alt="" aria-hidden="true" draggable={false} />
      )}
      {(branding === "name" || (branding === "logo" && formFactor === "phone")) && (
        <span className="metro-live-tile-name" aria-hidden="true">
          {shortName ?? name}
        </span>
      )}
      {!iconLayout && !phoneTile && <Badge badge={badge} decorative className="metro-live-tile-badge" lang={lang} />}
    </>
  );
  return (
    <>
      {href === undefined ? (
        <button type="button" {...(shared as unknown as ComponentPropsWithRef<"button">)}>
          {children}
        </button>
      ) : (
        <a href={href} {...shared}>
          {children}
        </a>
      )}
      {announce && (
        <span className="metro-visually-hidden" aria-live="polite" lang={announcement.lang ?? lang}>
          {announcement.key === newest ? announcement.text : ""}
        </span>
      )}
    </>
  );
}

/** Sizes in order, for size pickers. */
export const tileSizes: readonly TileSize[] = sizeList;
