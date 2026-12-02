import {
  Icon,
  MetroPortal,
  classes,
  mergeRefs,
  useControllableState,
  useEvent,
  useMetroDirection,
} from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { curves, run, startMotion } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { bindLayer } from "@ui-sdk/core";
import type { LayerDismissReason } from "@ui-sdk/core";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, MouseEvent, ReactElement, ReactNode } from "react";

import { domId } from "../shared/dom.js";
import { clampCenter, findRing, fitScale, hasBoth, outerRadius, stopsOf } from "./geometry.js";
import type { RadialMenuItemData, RadialPoint, RadialRing as Ring, RadialStop } from "./geometry.js";
import { itemsFromChildren } from "./radial-menu-item.js";
import { RadialRing, Swatch } from "./radial-ring.js";
import { useRadialInput } from "./use-radial-input.js";

export interface RadialMenuProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "onKeyDown" | "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onPointerLeave"
> {
  /** Name of the menu and of its main ring, such as "Text formatting". */
  label: string;
  /** Slots of the main ring as plain data, clockwise from the top. `null` leaves a slot empty. */
  items?: readonly (RadialMenuItemData | null)[] | undefined;
  /** `RadialMenuItem` and `RadialMenuSpacer` elements, used when `items` is left out. */
  children?: ReactNode;
  /** Center of the menu in viewport coordinates, such as beside the caret or where the user right-clicked. */
  anchor: RadialPoint | null;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Glyph of the closed button and of the center of the main ring. */
  icon: ReactNode;
  /** Glyph of the center while a wedge's ring is open. The default is the Back arrow. */
  backIcon?: ReactNode;
  /** Name of the center while the main ring is open. The default is "Close" and the label. */
  closeLabel?: string | undefined;
  /** Name of the center while a wedge's ring is open. The default is "Back to" and the parent ring's label. */
  backLabel?: ((ring: string) => string) | undefined;
  /** Name of a rim arrow. The default is "More" and the wedge's label, then "options". */
  moreLabel?: ((item: string) => string) | undefined;
  /**
   * Moves focus back to the content when the menu closes from the keyboard or after a command. The default focuses
   * the element that had focus when the menu opened.
   */
  onReturnFocus?: (() => void) | undefined;
}

const defaultBackIcon = <Icon name="back" />;
const defaultBackLabel = (ring: string): string => `Back to ${ring}`;
const defaultMoreLabel = (item: string): string => `More ${item} options`;

/** Pointer presses are handled by the menu as a whole; clicks from the keyboard or assistive technology land here. */
const fromKeys = (event: MouseEvent<HTMLButtonElement>): boolean => event.detail === 0;

/**
 * A round button beside the content that opens into a ring of up to eight wedges. Tap or click a wedge to run its
 * command. Its rim arrow, or a flick past the rim, opens the wedge's own ring; a dial ring picks one value and
 * previews it in the center as the pointer sweeps around. The center steps back a ring or closes the menu. Arrow
 * keys, Home and End move around the ring, Enter or Space runs, Esc steps back, and Tab closes. Mouse, touch, pen
 * and keyboard all work, and the ring mirrors in right-to-left layouts.
 */
export function RadialMenu({
  label,
  items,
  children,
  anchor,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  icon,
  backIcon = defaultBackIcon,
  closeLabel = `Close ${label}`,
  backLabel = defaultBackLabel,
  moreLabel = defaultMoreLabel,
  onReturnFocus,
  className,
  ref,
  style,
  onLostPointerCapture,
  ...props
}: RadialMenuProps): ReactElement | null {
  const [open, setOpen] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const rtl = useMetroDirection() === "rtl";
  const menuId = domId(useId(), "radial");
  const [path, setPath] = useState<readonly string[]>([]);
  const [hot, setHot] = useState<number | null>(null);
  const [focusStop, setFocusStop] = useState<RadialStop | null>(null);
  const [shownOpen, setShownOpen] = useState(open);
  const pending = useRef<"first" | RadialStop | null>(null);
  const motion = useRef<"sub" | "back" | null>(null);
  const wasOpen = useRef(false);
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const rootRef = useMemo(() => mergeRefs(ref, setElement), [ref]);
  const ringRef = useRef<HTMLDivElement>(null);
  const centerRef = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const exiting = useRef<MotionPlayback | null>(null);
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null);

  if (shownOpen !== open) {
    setShownOpen(open);
    if (!open) {
      setPath([]);
      setHot(null);
      setFocusStop(null);
    }
  }

  const root: Ring = { id: "", label, items: items ?? itemsFromChildren(children), dial: false };
  const ring = findRing(root, path);
  const scale = viewport ? fitScale(viewport.width, viewport.height) : 1;
  const center =
    anchor && viewport ? clampCenter(anchor, viewport.width, viewport.height, open ? outerRadius * scale : 24) : anchor;

  useLayoutEffect(() => {
    const view = element?.ownerDocument.defaultView;
    if (!view) return;
    const resize = (): void => setViewport({ width: view.innerWidth, height: view.innerHeight });
    resize();
    view.addEventListener("resize", resize);
    return () => view.removeEventListener("resize", resize);
  }, [element]);

  const focusStopElement = (stop: RadialStop | undefined): void => {
    const target = stop && element?.querySelector<HTMLElement>(`[data-stop="${stop.slot}-${stop.part}"]`);
    (target ?? centerRef.current)?.focus({ preventScroll: true });
  };

  const returnFocus = (): void => {
    const doc = element?.ownerDocument;
    const active = doc?.activeElement;
    if (active && active !== doc.body && active !== returnTo.current && !element?.contains(active)) return;
    if (onReturnFocus) onReturnFocus();
    else if (returnTo.current?.isConnected) returnTo.current.focus({ preventScroll: true });
  };

  const show = (focus: boolean): void => {
    setPath([]);
    if (focus) pending.current = "first";
    setOpen(true);
  };

  const dismiss = (): void => {
    exiting.current?.cancel();
    exiting.current = null;
    setOpen(false);
  };

  const collapse = (focus: boolean): void => {
    if (exiting.current) return;
    const node = ringRef.current;
    const finish = (): void => {
      setOpen(false);
      if (focus) returnFocus();
    };
    if (!node) {
      finish();
      return;
    }
    const frames = [
      { opacity: 1, scale: "1" },
      { opacity: 0, scale: "0.25" },
    ];
    const playback = startMotion(node, frames, { duration: 167, easing: curves.accelerate });
    exiting.current = playback;
    const waitForExit = async (): Promise<void> => {
      const finished = await playback.finished;
      if (exiting.current !== playback) return;
      exiting.current = null;
      if (finished) finish();
    };
    void waitForExit();
  };

  const hasMenuFocus = (): boolean => element?.contains(element.ownerDocument.activeElement) ?? false;

  const enter = (item: RadialMenuItemData, focus: boolean): void => {
    if (!item.items) return;
    setPath((current) => [...current, item.id]);
    setHot(null);
    motion.current = "sub";
    if (focus || hasMenuFocus()) pending.current = "first";
    else setFocusStop(null);
  };

  const back = (focus: boolean): void => {
    if (exiting.current) return;
    const moveFocus = focus || hasMenuFocus();
    if (path.length === 0) {
      collapse(moveFocus);
      return;
    }
    const parentId = path.at(-1);
    const parentItems = findRing(root, path.slice(0, -1)).items;
    const slot = parentItems.findIndex((item) => item?.id === parentId);
    const parentItem = parentItems[slot];
    setPath((current) => current.slice(0, -1));
    setHot(null);
    motion.current = "back";
    if (moveFocus) pending.current = parentItem ? { slot, part: hasBoth(parentItem) ? "more" : "item" } : "first";
    else setFocusStop(null);
  };

  const activate = (stop: RadialStop, fromKeyboard: boolean): void => {
    if (exiting.current) return;
    const item = ring.items[stop.slot];
    if (!item || item.disabled) return;
    if (stop.part === "more" || !item.onSelect) {
      enter(item, fromKeyboard);
      return;
    }
    item.onSelect();
    collapse(true);
  };

  const input = useRadialInput({
    open,
    root: element,
    ring,
    rtl,
    hot,
    focusStop,
    setHot,
    setFocusStop,
    show,
    back,
    collapse,
    dismiss,
    activate,
    focusStopElement,
  });

  // Ring changes play their motion and move focus once the new ring is in the DOM.
  useLayoutEffect(() => {
    const node = ringRef.current;
    if (!open || !element || !node) {
      wasOpen.current = false;
      return;
    }
    const entering = wasOpen.current ? motion.current : "open";
    wasOpen.current = true;
    if (entering === "open") {
      const active = element.ownerDocument.activeElement;
      returnTo.current = active instanceof HTMLElement ? active : null;
      // Opening from outside the menu, such as a shortcut, moves focus into the ring.
      if (pending.current === null && !input.pressing()) pending.current = "first";
    }
    if (entering) {
      motion.current = null;
      const turn = rtl ? 1 : -1;
      const from =
        entering === "open"
          ? { opacity: 0, scale: "0.25", rotate: `${turn * 60}deg` }
          : { opacity: 0, scale: entering === "sub" ? "0.85" : "1.1", rotate: `${turn * 30}deg` };
      void run(node, [from, { opacity: 1, scale: "1", rotate: "0deg" }], {
        duration: entering === "open" ? 280 : 220,
        easing: curves.decelerate,
      });
    }
    const target = pending.current;
    if (target === null) return;
    pending.current = null;
    focusStopElement(target === "first" ? stopsOf(ring)[0] : target);
  });

  const dismissLayer = useEvent((reason: LayerDismissReason) => {
    if (reason === "escape-key") back(true);
    else dismiss();
  });
  useLayoutEffect(() => {
    if (!open || !element) return;
    const unbind = bindLayer(element, { onDismiss: dismissLayer });
    return () => {
      exiting.current?.cancel();
      exiting.current = null;
      unbind();
    };
  }, [open, element, dismissLayer]);

  if (!center) return null;

  const focusedSlot = focusStop?.slot ?? null;
  const highlight = hot ?? (ring.dial ? null : focusedSlot);
  const shown = ring.items[hot ?? focusedSlot ?? -1];
  const preview = ring.dial ? (shown ?? ring.items.find((item) => item?.checked)) : null;
  const parent = path.length > 0 ? findRing(root, path.slice(0, -1)) : null;
  let centerLabel = label;
  if (open) centerLabel = parent ? backLabel(parent.label) : closeLabel;
  const inlineX = rtl && viewport ? viewport.width - center.x : center.x;
  const hintAbove = viewport && viewport.height - center.y - outerRadius * scale < 40 && center.y > viewport.height / 2;
  const position: MetroStyle = {
    "--metro-radial-x": `${inlineX}px`,
    "--metro-radial-y": `${center.y}px`,
    "--metro-radial-scale": scale,
  };
  let glyph: ReactNode = open && path.length > 0 ? backIcon : icon;
  if (preview?.swatch) glyph = <Swatch color={preview.swatch} center />;
  else if (preview) glyph = <span className="metro-radial-menu-value">{preview.text ?? preview.label}</span>;

  return (
    <MetroPortal>
      <div
        {...props}
        ref={rootRef}
        className={classes("metro-radial-menu", className)}
        data-open={open ? "" : undefined}
        style={{ ...position, ...style }}
        {...input.handlers}
        onLostPointerCapture={(event) => {
          input.handlers.onLostPointerCapture(event);
          onLostPointerCapture?.(event);
        }}
      >
        {open && (
          <RadialRing
            ref={ringRef}
            ring={ring}
            menuId={menuId}
            highlight={highlight}
            focusStop={focusStop}
            moreLabel={moreLabel}
            onActivate={(event, stop) => {
              if (fromKeys(event)) activate(stop, true);
            }}
            onFocusStop={setFocusStop}
          />
        )}
        {open && shown && (
          <p className="metro-radial-menu-hint" data-hint-above={hintAbove ? "" : undefined} aria-hidden="true">
            {shown.label}
          </p>
        )}
        <button
          ref={centerRef}
          type="button"
          className="metro-radial-menu-center"
          tabIndex={open && focusStop ? -1 : 0}
          aria-label={centerLabel}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          onClick={(event) => {
            if (!fromKeys(event)) return;
            if (open) back(true);
            else show(true);
          }}
        >
          {glyph}
        </button>
      </div>
    </MetroPortal>
  );
}
