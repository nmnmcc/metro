import { classes, mergeRefs, usePrefersReducedMotion } from "@nmnmcc/metro-core";
import { startMotion, useMotionChange, useTilt } from "@nmnmcc/metro-motion";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";
import { useMotionAllowed } from "../live-tile/use-tile-motion.js";
import { hubTileAnimator } from "./hub-tile-animator.js";
import type { HubTileAnimator, HubTileRegistration, HubTileState } from "./hub-tile-animator.js";

/** Hub tile sizes in phone px: default 173 × 173, small 99 × 99, medium 210 × 210, large 432 × 210. */
export type HubTileSize = "default" | "small" | "medium" | "large";

export interface HubTileProps extends Omit<ComponentPropsWithRef<"a">, "children" | "title"> {
  /** Front image (decorative: the title names the tile). */
  image?: string;
  /** Title on the accent panel that drops over the image; also the bottom line of the back. */
  title?: string;
  /** Back text, wrapped. */
  message?: string;
  /** Short back text in large type, shown instead of `message` when `showNotification` is set. */
  notification?: string;
  showNotification?: boolean;
  size?: HubTileSize;
  /** Hold still (and leave the random animation pool). */
  frozen?: boolean;
  /** Group for {@link freezeHubTiles} / {@link unfreezeHubTiles}. */
  group?: string;
  /** Called when the tile is frozen or unfrozen, including through its group. */
  onFrozenChange?: (frozen: boolean) => void;
  /** Animator; defaults to the shared one. */
  animator?: HubTileAnimator;
  /** Tilt when pressed (default `true`). */
  tilt?: boolean;
}

/** Title-panel offset per state, as a fraction of the tile height (the panel is twice the tile's height). */
const offsets: Readonly<Record<HubTileState, number>> = {
  expanded: -1,
  semiexpanded: -0.4566,
  collapsed: 0,
  flipped: -1,
};
const easeOut = "cubic-bezier(0.215, 0.61, 0.355, 1)";
const duration = 850;

/**
 * Hub tile (phone): an image tile that comes alive at random — its accent title panel drops partway over the
 * image, then all the way, then lifts; or it flips over to a message (or a short notification in large type) with
 * the title along the bottom. Transitions take 850 ms with a cubic ease-out; a flip swaps faces as the tile turns
 * edge-on (about 185 ms in). Tiles animate one at a time through
 * a shared animator; freeze them individually (`frozen`) or by `group`. Small tiles show only the image. Motion
 * stops while hovered, focused, off screen or with reduced motion.
 */
export function HubTile({
  image,
  title = "",
  message = "",
  notification = "",
  showNotification = false,
  size = "default",
  frozen = false,
  group = "",
  onFrozenChange,
  animator = hubTileAnimator,
  tilt = true,
  className,
  ref,
  href,
  "aria-label": ariaLabel,
  ...props
}: HubTileProps): ReactElement {
  const [state, setState] = useState<HubTileState>("expanded");
  const root = useRef<HTMLElement | null>(null);
  const tiltRef = useTilt<HTMLElement>({ disabled: !tilt });
  const refs = useMemo(() => mergeRefs<HTMLElement>(root, tiltRef, ref as never), [tiltRef, ref]);
  const reduced = usePrefersReducedMotion();
  const allowed = useMotionAllowed(root, false);

  const canDrop = title !== "";
  const canFlip = showNotification ? notification !== "" : message !== "";
  const latest = useRef({ canDrop, canFlip, small: size === "small", active: allowed && !reduced, state });
  latest.current = { canDrop, canFlip, small: size === "small", active: allowed && !reduced, state };

  const registration = useMemo<HubTileRegistration>(
    () => ({
      group,
      frozen,
      canDrop: () => latest.current.canDrop,
      canFlip: () => latest.current.canFlip,
      isSmall: () => latest.current.small,
      active: () => latest.current.active,
      getState: () => latest.current.state,
      setState: (next) => {
        latest.current.state = next;
        setState(next);
      },
    }),
    // A new group or size registers anew (the tile returns to its image).
    // biome-ignore lint/correctness/useExhaustiveDependencies: frozen is read once at registration; later changes go through freeze/unfreeze
    [group, size, animator],
  );

  useEffect(() => animator.register(registration), [animator, registration]);
  useEffect(() => {
    if (frozen) animator.freeze(registration);
    else animator.unfreeze(registration);
  }, [frozen, animator, registration]);
  const frozenNow = useSyncExternalStore(
    animator.subscribe,
    () => animator.isFrozen(registration),
    () => frozen,
  );
  const reported = useRef(frozenNow);
  useEffect(() => {
    if (reported.current === frozenNow) return;
    reported.current = frozenNow;
    onFrozenChange?.(frozenNow);
  }, [frozenNow, onFrozenChange]);

  // Lose the back or the title panel when its content goes away.
  if (
    (!canDrop && (state === "semiexpanded" || state === "collapsed")) ||
    (!canFlip && state === "flipped") ||
    size === "small"
  ) {
    if (state !== "expanded") setState("expanded");
  }

  const panel = useRef<HTMLSpanElement>(null);
  const viewport = useRef<HTMLSpanElement>(null);
  useMotionChange(panel, state, (element, next, from) => {
    const height = viewport.current?.clientHeight ?? 0;
    return startMotion(
      element,
      [{ translate: `0 ${offsets[from] * height}px` }, { translate: `0 ${offsets[next] * height}px` }],
      {
        duration,
        easing: easeOut,
      },
    );
  });
  useMotionChange(viewport, state === "flipped", (element, to) =>
    startMotion(
      element,
      [{ transform: `rotateX(${to ? 0 : 180}deg)` }, { transform: `rotateX(${to ? 180 : 360}deg)` }],
      {
        duration,
        easing: easeOut,
      },
    ),
  );

  const back = showNotification ? notification : message;
  const label =
    ariaLabel ?? [title.replace(/\s+/g, " ").trim(), back.replace(/\s+/g, " ").trim()].filter(Boolean).join(", ");
  const shared = {
    ...props,
    ref: refs,
    ...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel }),
    "data-size": size,
    "data-state": state,
    "data-frozen": frozenNow ? "" : undefined,
    className: classes("metro-hub-tile", className),
  };
  const content = (
    <>
      {ariaLabel === undefined && <span className="metro-visually-hidden">{label}</span>}
      <span ref={viewport} className="metro-hub-tile-viewport" aria-hidden="true">
        <span ref={panel} className="metro-hub-tile-panel">
          <span className="metro-hub-tile-title">{title}</span>
          <span className="metro-hub-tile-image">
            {image && <img src={image} alt="" draggable={false} decoding="async" />}
          </span>
          <span className="metro-hub-tile-back">
            {showNotification ? (
              <span className="metro-hub-tile-notification">{notification}</span>
            ) : (
              <span className="metro-hub-tile-message">{message}</span>
            )}
            <span className="metro-hub-tile-back-title">{title.replace(/\s*\n\s*/g, " ")}</span>
          </span>
        </span>
      </span>
    </>
  );
  return href === undefined ? (
    <button type="button" {...(shared as unknown as ComponentPropsWithRef<"button">)}>
      {content}
    </button>
  ) : (
    <a href={href} {...shared}>
      {content}
    </a>
  );
}
