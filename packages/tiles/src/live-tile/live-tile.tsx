import { classes, contrast, mergeRefs, parseHex, useMetroPlatform } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { useMemo, useState } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

import { Badge, badgeLabel } from "../badge/badge.js";
import type { BadgeLabels, BadgeProps } from "../badge/badge.js";
import { opaqueTileColor, phoneTileCount, phoneTileSummary } from "../content/phone-tile.js";
import type { PhoneTile } from "../content/phone-tile.js";
import { isPeekLayout, layoutForSize, layoutSummary, resolveBranding } from "../content/tile-content.js";
import type { TileBranding, TileContent, TileSize } from "../content/tile-content.js";
import { systemScheduler } from "../scheduler/scheduler.js";
import type { TileScheduler } from "../scheduler/scheduler.js";
import { TileTarget } from "../shared/tile-target.js";
import { TileLayerFace } from "./tile-layer.js";
import { visibleTileNotifications } from "./tile-queue.js";
import type { TileQueueState } from "./tile-queue.js";
import { tileMotion, useMotionAllowed, useTileFaces, useTileTimer } from "./use-tile-motion.js";
import type { TileInterval, TileItem, TileLayer, TileSide } from "./use-tile-motion.js";

/** Props for `LiveTile`. */
export interface LiveTileProps extends Omit<ComponentPropsWithRef<"a">, "children" | "content"> {
  /** App or destination name: the tile's accessible name and its `name` branding. */
  name: string;
  /** Shorter name for the branding corner. */
  shortName?: string;
  /** Default: `medium`. The phone has no large tile and shows it wide. */
  size?: TileSize;
  /** Default face: a logo image per size (or one for all), drawn over the tile color. */
  logo?: string | Partial<Record<TileSize, string>>;
  /** Small logo for `logo` branding (desktop). The default is the small or medium logo. */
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
  /** A count or status icon in the end corner. */
  badge?: BadgeProps["badge"];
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
  /** Clock for motion and expiry; inject a manual scheduler in tests. */
  scheduler?: TileScheduler;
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
 * A Start tile shows the app’s latest content. It has one target, a link when it has an `href` and a button when
 * it does not. Its accessible name sums up what it shows. Desktop takes small, medium, wide, and large. Phone
 * takes small, medium, and wide. Each size uses typed layouts. Peek layouts slide between faces on desktop and
 * flip on phone. The queue cycles through up to five updates. An update slides in on desktop and flips in on
 * phone. Phone also supports flip, cycle, and iconic styles. Motion pauses on hover or focus, off screen, or when
 * `paused` is set. It follows reduced motion. The default logo face shows when there is no content.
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
  const refs = useMemo(() => mergeRefs<HTMLElement>(setRoot, ref), [ref]);
  const motionAllowed = useMotionAllowed(root, paused);

  // What the tile can show, newest first; the default face when nothing applies.
  const items = useMemo((): readonly [TileItem, ...TileItem[]] => {
    if (phoneTile) return [{ key: "phone", phoneTile }];
    const list: TileItem[] = queue
      ? visibleTileNotifications(queue, size, { formFactor, publicSurface }).flatMap((entry) => {
          const layout = layoutForSize(entry.content, size, formFactor);
          return layout ? [{ key: entry.key, content: entry.content, layout, private: entry.private }] : [];
        })
      : [];
    if (!queue && content) {
      const layout = layoutForSize(content, size, formFactor);
      if (layout) list.push({ key: "content", content, layout });
    }
    const [first, ...rest] = list;
    return first ? [first, ...rest] : [{ key: "default" }];
  }, [phoneTile, queue, content, size, formFactor, publicSurface]);

  // Position in the queue and face; a new update jumps to the front.
  const newest = items[0].key;
  const [position, setPosition] = useState<{ key: string; side: TileSide }>({ key: newest, side: "front" });
  const [seenNewest, setSeenNewest] = useState(newest);
  if (newest !== seenNewest) {
    setSeenNewest(newest);
    setPosition({ key: newest, side: "front" });
  }
  const current = items.find((item) => item.key === position.key) ?? items[0];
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
      setPosition({ key: (items[(index + 1) % items.length] ?? items[0]).key, side: "front" });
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

  const asLink = href !== undefined;
  const faces = useTileFaces({
    current,
    side,
    formFactor,
    publicSurface,
    asLink,
    motionAllowed,
    cycleIndex,
    cycleCount,
    mosaic,
  });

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
  const [announcement, setAnnouncement] = useState<{ key: string; text: string; lang?: string | undefined }>({
    key: newest,
    text: "",
  });
  if (announce && announcement.key !== newest) {
    const [item] = items;
    setAnnouncement({
      key: newest,
      text: item.layout ? `${name}: ${layoutSummary(item.layout)}` : "",
      lang: item.content?.lang,
    });
  }

  const iconLayout = current.layout?.layout === "icon" || current.layout?.layout === "icon-text";
  const iconBadge = iconLayout ? (
    <Badge badge={badge} decorative animate={false} className="metro-tile-icon-badge" lang={lang} />
  ) : undefined;
  const layer = (entry: TileLayer, role: "incoming" | "outgoing"): ReactElement => (
    <TileLayerFace
      key={entry.item.key}
      layer={entry}
      role={role}
      size={size}
      formFactor={formFactor}
      cycleIndex={cycleIndex}
      mosaic={mosaic.cells}
      formatCount={formatCount}
      iconBadge={iconBadge}
      logo={logoFor(logo, size)}
    />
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
        (current.layout.layout === "image-collection" && !("caption" in current.layout)) ||
        ((current.layout.layout === "peek-image" || current.layout.layout === "peek-collection") && side === "front"));
  const tileStyle: MetroStyle = {
    ...(fill ? { "--metro-tile-background": fill } : {}),
    ...(foreground ? { "--metro-tile-foreground": foreground } : {}),
    ...style,
  };
  return (
    <>
      <TileTarget
        {...props}
        href={href}
        lang={lang}
        ref={refs}
        tilt={tilt}
        aria-label={ariaLabel}
        style={tileStyle}
        data-size={size}
        data-form-factor={formFactor}
        data-side={side}
        data-branding={branding}
        data-style={phoneTile?.style}
        data-layout={current.layout?.layout ?? (phoneTile ? undefined : "default")}
        data-cycle={cycleCount > 1 ? cycleIndex % cycleCount : undefined}
        data-over-image={overImage ? "" : undefined}
        className={classes("metro-live-tile", className)}
      >
        {/* The name comes from hidden text rather than aria-label, so it never disagrees with the visible content. */}
        {ariaLabel === undefined && (
          <span className="metro-visually-hidden">
            {name}
            {summary && <span lang={current.content?.lang}>{`, ${summary}`}</span>}
            {status && `, ${status}`}
          </span>
        )}
        <span ref={faces.stage} className="metro-live-tile-stage" aria-hidden="true">
          {faces.leaving.map((outgoing) => layer(outgoing, "outgoing"))}
          {layer(faces.current, "incoming")}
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
      </TileTarget>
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
