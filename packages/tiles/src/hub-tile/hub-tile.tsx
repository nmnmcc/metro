import { classes, mergeRefs, usePrefersReducedMotion } from "@nmnmcc/metro-core";
import { clearMotion, startMotion, useMotionChange, useTilt } from "@nmnmcc/metro-motion";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";
import { useMotionAllowed } from "../live-tile/use-tile-motion.js";
import { hubTileAnimator } from "./hub-tile-animator.js";
import type { HubTileAnimator, HubTileRegistration, HubTileState } from "./hub-tile-animator.js";

/** Hub tile sizes in phone px: default 173 × 173, small 99 × 99, medium 210 × 210, large 432 × 210. */
export type HubTileSize = "default" | "small" | "medium" | "large";

export interface HubTileProps extends Omit<ComponentPropsWithRef<"a">, "children" | "title"> {
  /** Decorative front image. Provide an accessible name for an image-only tile. */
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

/** Fractional translate against the panel, which is twice the height of the tile. */
const offsets: Readonly<Record<HubTileState, number>> = {
  expanded: -50,
  semiexpanded: -22.83,
  collapsed: 0,
  flipped: -50,
};
const easeOut = "cubic-bezier(0.215, 0.61, 0.355, 1)";
const duration = 850;

/**
 * Hub tile (phone): an image tile that comes alive at random — its accent title panel drops partway over the
 * image, then all the way, then lifts; or it flips over to a message (or a short notification in large type) with
 * the title along the bottom. Transitions take 850 ms with a cubic ease-out; a flip swaps faces as the tile turns
 * edge-on (about 185 ms in). Tiles animate one at a time through
 * a shared animator; freeze them individually (`frozen`) or by `group`. Small tiles show only the image. Automatic
 * updates pause while hovered, focused, off screen or with reduced motion.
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
  const [element, setElement] = useState<HTMLElement | null>(null);
  const tiltRef = useTilt<HTMLElement>({ disabled: !tilt });
  const refs = useCallback(
    (node: HTMLElement | null) => mergeRefs<HTMLElement>(setElement, tiltRef, ref)(node),
    [tiltRef, ref],
  );
  const reduced = usePrefersReducedMotion();
  const allowed = useMotionAllowed(element, false);

  const canDrop = title !== "";
  const canFlip = showNotification ? notification !== "" : message !== "";
  const small = size === "small";
  const latest = useRef({ canDrop, canFlip, frozen, small, active: allowed, state });
  useLayoutEffect(() => {
    latest.current = { canDrop, canFlip, frozen, small, active: allowed, state };
  }, [canDrop, canFlip, frozen, small, allowed, state]);

  const registration = useMemo<HubTileRegistration>(
    () => ({
      group,
      get frozen() {
        return latest.current.frozen;
      },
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
    [group],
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
    state !== "expanded" &&
    (small || (!canDrop && (state === "semiexpanded" || state === "collapsed")) || (!canFlip && state === "flipped"))
  ) {
    setState("expanded");
  }

  const panel = useRef<HTMLSpanElement>(null);
  const viewport = useRef<HTMLSpanElement>(null);
  useMotionChange(panel, offsets[state], (node, next, from) => {
    if (!canDrop || small) return;
    return startMotion(node, [{ translate: `0 ${from}%` }, { translate: `0 ${next}%` }], {
      duration,
      easing: easeOut,
    });
  });
  useMotionChange(viewport, state === "flipped", (node, to) => {
    if (!canFlip || small) return;
    return startMotion(
      node,
      [{ transform: `rotateX(${to ? 0 : 180}deg)` }, { transform: `rotateX(${to ? 180 : 360}deg)` }],
      {
        duration,
        easing: easeOut,
      },
    );
  });
  useLayoutEffect(() => {
    if (!reduced) return;
    if (panel.current) clearMotion(panel.current);
    if (viewport.current) clearMotion(viewport.current);
  }, [reduced]);

  const back = showNotification ? notification : message;
  const label =
    ariaLabel ??
    [title.replaceAll(/\s+/gu, " ").trim(), back.replaceAll(/\s+/gu, " ").trim()].filter(Boolean).join(", ");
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
            <span className="metro-hub-tile-back-title">{title.replaceAll(/\s*\n\s*/gu, " ")}</span>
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
