import { Icon, MetroPortal, classes, useControllableState, useMetroDirection } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { curves, run } from "@nmnmcc/metro-motion";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, MouseEvent, ReactElement, ReactNode } from "react";

import { domId } from "../shared/dom.js";
import { clampCenter, findRing, stopsOf } from "./geometry.js";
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
  style,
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
  const rootRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const closing = useRef(0);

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
  const center = anchor && open ? clampCenter(anchor, window.innerWidth, window.innerHeight) : anchor;

  const focusStopElement = (stop: RadialStop | undefined): void => {
    if (stop) rootRef.current?.querySelector<HTMLElement>(`[data-stop="${stop.slot}-${stop.part}"]`)?.focus();
  };

  const returnFocus = (): void => {
    if (onReturnFocus) onReturnFocus();
    else if (returnTo.current?.isConnected) returnTo.current.focus({ preventScroll: true });
  };

  const show = (focus: boolean): void => {
    closing.current += 1;
    setPath([]);
    setOpen(true);
    if (focus) pending.current = "first";
  };

  const collapse = (focus: boolean): void => {
    const element = ringRef.current;
    const token = (closing.current += 1);
    const finish = (): void => {
      if (token !== closing.current) return;
      setOpen(false);
      if (focus) returnFocus();
    };
    if (!element) {
      finish();
      return;
    }
    const frames = [
      { opacity: 1, scale: "1" },
      { opacity: 0, scale: "0.25" },
    ];
    void run(element, frames, { duration: 167, easing: curves.accelerate, fill: "forwards" }).then(finish);
  };

  const enter = (item: RadialMenuItemData, focus: boolean): void => {
    if (!item.items) return;
    setPath((current) => [...current, item.id]);
    setHot(null);
    motion.current = "sub";
    if (focus) pending.current = "first";
    else setFocusStop(null);
  };

  const back = (focus: boolean): void => {
    if (path.length === 0) {
      collapse(focus);
      return;
    }
    const parentId = path.at(-1);
    const slot = findRing(root, path.slice(0, -1)).items.findIndex((item) => item?.id === parentId);
    setPath((current) => current.slice(0, -1));
    setHot(null);
    motion.current = "back";
    if (focus && slot >= 0) pending.current = { slot, part: "item" };
  };

  const activate = (stop: RadialStop, fromKeyboard: boolean): void => {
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
    root: rootRef,
    ring,
    rtl,
    hot,
    focusStop,
    setHot,
    setFocusStop,
    show,
    back,
    collapse,
    activate,
    focusStopElement,
  });

  // Ring changes play their motion and move focus once the new ring is in the DOM.
  useLayoutEffect(() => {
    const element = ringRef.current;
    const entering = open && !wasOpen.current ? "open" : motion.current;
    wasOpen.current = open;
    if (entering === "open") {
      const active = rootRef.current?.ownerDocument.activeElement;
      returnTo.current = active instanceof HTMLElement ? active : null;
      // Opening from outside the menu, such as a shortcut, moves focus into the ring.
      if (pending.current === null && !input.pressing()) pending.current = "first";
    }
    if (element && entering) {
      motion.current = null;
      const turn = rtl ? 1 : -1;
      const from =
        entering === "open"
          ? { opacity: 0, scale: "0.25", rotate: `${turn * 60}deg` }
          : { opacity: 0, scale: entering === "sub" ? "0.85" : "1.1", rotate: `${turn * 30}deg` };
      void run(element, [from, { opacity: 1, scale: "1", rotate: "0deg" }], {
        duration: entering === "open" ? 280 : 220,
        easing: curves.decelerate,
      });
    }
    const target = pending.current;
    if (target === null || !element) return;
    pending.current = null;
    focusStopElement(target === "first" ? stopsOf(ring)[0] : target);
  });

  useEffect(() => {
    if (!open) return;
    const doc = rootRef.current?.ownerDocument;
    if (!doc) return;
    const dismiss = (event: PointerEvent): void => {
      if (event.target instanceof Node && rootRef.current?.contains(event.target)) return;
      closing.current += 1;
      setOpen(false);
    };
    doc.addEventListener("pointerdown", dismiss, true);
    return () => doc.removeEventListener("pointerdown", dismiss, true);
  }, [open, rootRef, setOpen]);

  if (!center) return null;

  const focusedSlot = focusStop?.slot ?? null;
  const highlight = hot ?? (ring.dial ? null : focusedSlot);
  const shown = ring.items[hot ?? focusedSlot ?? -1];
  const preview = ring.dial ? (shown ?? ring.items.find((item) => item?.checked)) : null;
  const parent = path.length > 0 ? findRing(root, path.slice(0, -1)) : null;
  let centerLabel = label;
  if (open) centerLabel = parent ? backLabel(parent.label) : closeLabel;
  const inlineX = rtl ? window.innerWidth - center.x : center.x;
  const position: MetroStyle = { "--metro-radial-x": `${inlineX}px`, "--metro-radial-y": `${center.y}px` };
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
          <p className="metro-radial-menu-hint" aria-hidden="true">
            {shown.label}
          </p>
        )}
        <button
          type="button"
          className="metro-radial-menu-center"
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
