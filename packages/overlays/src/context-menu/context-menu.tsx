import {
  focusMenuEdge,
  menuItems,
  useMenuKeyboard,
  MetroPortal,
  classes,
  composeHandlers,
  mergeRefs,
  useEvent,
  useMetro,
  usePressAndHold,
} from "@nmnmcc/metro-core";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type {
  ComponentPropsWithRef,
  KeyboardEvent,
  MouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
  ReactNode,
} from "react";

import { MenuContext } from "../menu/menu-context.js";
import { anchorName, domId, providerOf, screenRect } from "../shared/dom.js";
import { PopupPortal } from "../shared/popup-portal.js";
import { usePopoverState } from "../shared/use-popover.js";
import { unfoldMenu, zoomOutPage } from "./phone-motion.js";
import type { PageZoom } from "./phone-motion.js";
import { phoneMenuWidth, placePhoneMenu } from "./phone-placement.js";
import type { PhoneMenuFrame } from "./phone-placement.js";

/** A point (pointer position) or a rectangle (a text selection or an item), in viewport coordinates. */
export interface ContextMenuAnchor {
  readonly x: number;
  readonly y: number;
  readonly width?: number | undefined;
  readonly height?: number | undefined;
}

/** Side of a selection the desktop menu prefers. A pointer point always opens the menu above the point. */
export type ContextMenuPlacement = "above" | "below" | "start" | "end";

/** Use at most five commands in a context menu. */
export const contextMenuLimit = 5;

export interface ContextMenuProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  /** `MenuItem`, `MenuCheckboxItem` and `MenuSeparator` elements; at most five commands. */
  items: ReactNode;
  /** Name that assistive technology reads for the menu, such as "Photo actions". */
  label: string;
  /** The owner: right-click, press-and-hold, Shift+F10 or the Menu key on it opens the menu. */
  children?: ReactNode;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Opens the menu here when `open` is set by the app, such as around a text selection. The default is the owner. */
  anchor?: ContextMenuAnchor | undefined;
  /** Side of a selection or of the focused owner the desktop menu prefers. The default is `above`. */
  placement?: ContextMenuPlacement | undefined;
  /** Phone: zoom the page out behind the menu. `true` by default. */
  zoom?: boolean | undefined;
  /** Phone: fade the page toward the canvas behind the menu. `true` by default. */
  dim?: boolean | undefined;
  /** Leaves the owner's native behavior alone. */
  disabled?: boolean | undefined;
}

interface Request {
  readonly rect: { x: number; y: number; width: number; height: number };
  readonly point: boolean;
  readonly invoker?: HTMLElement | null | undefined;
}

interface Contact {
  readonly target: Element;
  readonly pointerId: number;
}

const nativeEditing =
  "input, textarea, select, [contenteditable]:not([contenteditable='false']), [data-native-context-menu]";

function prefersNativeMenu(target: EventTarget): boolean {
  return target instanceof Element && target.closest(nativeEditing) !== null;
}

function focusTarget(target: Element): HTMLElement | null {
  return target.closest<HTMLElement>("button:not(:disabled), a[href], [tabindex]:not(:disabled)");
}

function fromAnchor({ x, y, width, height }: ContextMenuAnchor): Request {
  return { rect: { x, y, width: width ?? 0, height: height ?? 0 }, point: width === undefined && height === undefined };
}

function focusFirstCommand(menu: HTMLElement): void {
  if (!focusMenuEdge(menu, "first")) menu.focus({ preventScroll: true });
}

function positionPhoneMenu(
  menu: HTMLElement,
  portal: HTMLElement,
  ownerBox: DOMRect | undefined,
  target: Request | null,
): PhoneMenuFrame {
  const screen = screenRect(portal);
  const wp = Number(getComputedStyle(menu).getPropertyValue("--metro-wp").replace("px", "")) || 1;
  const region = target && !target.point ? target.rect : ownerBox;
  const point = target?.point ? { x: target.rect.x, y: target.rect.y } : undefined;
  const landscapeWidth = 480 * wp;
  Object.assign(menu.style, {
    width: `${phoneMenuWidth(screen, landscapeWidth)}px`,
    maxHeight: `${screen.height}px`,
    minHeight: "",
  });
  const frame = placePhoneMenu({
    screen,
    menuHeight: menu.offsetHeight,
    owner: region && { left: region.x, top: region.y, width: region.width, height: region.height },
    point,
    landscapeWidth,
  });
  Object.assign(menu.style, {
    left: `${frame.left}px`,
    top: `${frame.top}px`,
    minHeight: `${frame.minHeight}px`,
  });
  Object.assign(menu.dataset, { reversed: String(frame.reversed) });
  return frame;
}

const desktopPlacement = { above: "top", below: "bottom", start: "start", end: "end" } as const;

/**
 * Metro context menu: local commands for an object or a text selection, opened where the user asked for them.
 * Opens by right-click, by press-and-hold (touch or pen), by Shift+F10 or the Menu key, or by the app at a point
 * or around a selection. Text fields keep the browser's own clipboard menu.
 *
 * - Desktop: a list in the surface colors just above the pointer or finger, centered on it, or beside the
 *   selection. It moves to the other side when there is no room.
 * - Phone: a full-width band below or above the owner that unfolds into view while the page zooms out to 94% and
 *   fades 30% toward the canvas. The owner stays at full size above the shade. Tapping outside or Back (Esc)
 *   closes it.
 */
export function ContextMenu({
  items,
  label,
  children,
  open,
  defaultOpen,
  onOpenChange,
  anchor,
  placement = "above",
  zoom = true,
  dim = true,
  disabled = false,
  ref,
  className,
  onContextMenu,
  onKeyDown,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
  onClickCapture,
  ...props
}: ContextMenuProps): ReactElement {
  const reactId = useId();
  const { platform, portal } = useMetro();
  const phone = platform === "phone";
  const menuId = domId(reactId, "menu");
  const anchorId = anchorName(reactId);
  const owner = useRef<HTMLDivElement | null>(null);
  const invoker = useRef<HTMLElement | null>(null);
  const pageZoom = useRef<PageZoom | null>(null);
  const releasingZoom = useRef<PageZoom | null>(null);
  const unfolding = useRef<AbortController | null>(null);
  const [request, setRequest] = useState<Request | null>(null);
  // Callers often pass `anchor` as a new object each render; compare its numbers so effects run only on a move.
  const { x: anchorX, y: anchorY, width: anchorWidth, height: anchorHeight } = anchor ?? {};
  const position = useMemo(
    () =>
      request ??
      (anchorX === undefined || anchorY === undefined
        ? null
        : fromAnchor({ x: anchorX, y: anchorY, width: anchorWidth, height: anchorHeight })),
    [anchorHeight, anchorWidth, anchorX, anchorY, request],
  );
  const pendingRightClick = useRef<Request | null>(null);
  const holdContact = useRef<Contact | null>(null);
  const captureOnOpen = useRef<Contact | null>(null);
  const capturedPointer = useRef<number | null>(null);
  const captureHold = useEvent((element: HTMLElement): void => {
    const contact = captureOnOpen.current;
    captureOnOpen.current = null;
    if (!contact?.target.hasPointerCapture(contact.pointerId)) return;
    // The triggering release must count as inside the new popover for native light dismiss.
    element.setPointerCapture(contact.pointerId);
    capturedPointer.current = contact.pointerId;
  });

  const popover = usePopoverState({
    open,
    defaultOpen,
    onOpenChange,
    anchored: !phone,
    source: (element) => {
      const document = element.ownerDocument;
      const active = document.activeElement;
      const focused =
        active instanceof HTMLElement && active !== document.body && !element.contains(active) ? active : null;
      const target = captureOnOpen.current?.target;
      const ownerInvoker =
        focused && owner.current?.contains(focused)
          ? focused
          : (request?.invoker ?? (target && focusTarget(target)) ?? (owner.current && focusTarget(owner.current)));
      const lastInvoker = invoker.current?.isConnected ? invoker.current : null;
      invoker.current = ownerInvoker ?? focused ?? lastInvoker;
      return ownerInvoker ?? owner.current ?? invoker.current ?? undefined;
    },
    onShow: (element) => {
      pageZoom.current?.resume();
      captureHold(element);
      focusFirstCommand(element);
    },
    onBeforeHide: () => pageZoom.current?.reveal(),
    onHide: () => {
      capturedPointer.current = null;
      invoker.current = null;
      unfolding.current?.abort();
      const zoomed = pageZoom.current;
      pageZoom.current = null;
      releasingZoom.current = zoomed;
      if (zoomed)
        void (async () => {
          await zoomed.release();
          if (releasingZoom.current === zoomed) releasingZoom.current = null;
        })();
      setRequest(null);
    },
  });
  const { element: surface, open: menuOpen, setOpen } = popover;
  const close = useCallback(() => setOpen(false), [setOpen]);
  const context = useMemo(() => ({ close }), [close]);
  const keyboard = useMenuKeyboard(
    close,
    () => {
      pageZoom.current?.reveal();
      return invoker.current;
    },
    surface,
  );
  const ownerRef = useMemo(() => mergeRefs(ref, owner), [ref]);

  const openAt = (next: Request): void => {
    setRequest(next);
    setOpen(true);
  };

  // Desktop: move the invisible anchor box to the pointer, the selection or the owner before the menu shows.
  const anchorBox = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const box = anchorBox.current;
    if (!box || !menuOpen) return;
    const target = position?.rect ?? owner.current?.getBoundingClientRect();
    if (!target) return;
    Object.assign(box.style, {
      left: `${target.x}px`,
      top: `${target.y}px`,
      width: `${target.width}px`,
      height: `${target.height}px`,
    });
    if (request && surface?.matches(":popover-open")) focusFirstCommand(surface);
  }, [menuOpen, position, request, surface]);

  // Metro limit on the number of commands.
  useEffect(() => {
    if (!popover.open || !popover.element) return;
    const count = menuItems(popover.element).length;
    if (count > contextMenuLimit)
      throw new RangeError(`ContextMenu shows at most ${contextMenuLimit} commands; received ${count}.`);
  }, [popover.element, popover.open]);

  // Phone presentation: place the band, zoom the page out and unfold the menu.
  useLayoutEffect(() => {
    const menu = popover.element;
    if (!phone || !popover.open || !menu || !portal) return;
    const showBackdrop = (animateEnter: boolean, leaving?: PageZoom | null): void => {
      const backdrop = leaving?.resume() ? leaving : zoomOutPage(owner.current, portal, { zoom, dim, animateEnter });
      pageZoom.current = backdrop;
      const frame = positionPhoneMenu(menu, portal, backdrop.ownerBox, position);
      if (!animateEnter) return;
      const list = menu.querySelector<HTMLElement>(".metro-context-menu-list");
      const far = menu.querySelector<HTMLElement>(
        `.metro-context-menu-edge[data-edge="${frame.reversed ? "start" : "end"}"]`,
      );
      if (list) {
        const controller = new AbortController();
        unfolding.current = controller;
        void unfoldMenu(menu, list, far, controller.signal);
      }
    };
    if (pageZoom.current) {
      positionPhoneMenu(menu, portal, pageZoom.current.ownerBox, position);
    } else {
      const leaving = releasingZoom.current;
      releasingZoom.current = null;
      showBackdrop(popover.animateEnter, leaving);
    }

    let screen = screenRect(portal);
    const resize = (): void => {
      if (!menu.matches(":popover-open")) return;
      const next = screenRect(portal);
      if (
        next.left === screen.left &&
        next.top === screen.top &&
        next.width === screen.width &&
        next.height === screen.height
      )
        return;
      screen = next;
      unfolding.current?.abort();
      pageZoom.current?.dispose();
      showBackdrop(false);
    };
    const viewport = menu.ownerDocument.defaultView;
    const provider = providerOf(portal);
    const observer = new ResizeObserver(resize);
    if (provider) observer.observe(provider);
    viewport?.addEventListener("resize", resize);
    return () => {
      observer.disconnect();
      viewport?.removeEventListener("resize", resize);
    };
  }, [dim, phone, popover.animateEnter, popover.element, popover.open, portal, position, zoom]);

  useLayoutEffect(() => {
    if (!phone || !surface || !portal) return;
    return () => {
      unfolding.current?.abort();
      pageZoom.current?.dispose();
      releasingZoom.current?.dispose();
      pageZoom.current = null;
      releasingZoom.current = null;
    };
  }, [phone, portal, surface]);

  const hold = usePressAndHold({
    disabled,
    delay: phone ? 1000 : 500,
    onHold: ({ x, y }) => {
      captureOnOpen.current = holdContact.current;
      const targeted = holdContact.current?.target;
      openAt({ rect: { x, y, width: 0, height: 0 }, point: true, invoker: targeted && focusTarget(targeted) });
      if (surface?.matches(":popover-open")) captureHold(surface);
    },
  });

  const handleContextMenu = useEvent((event: MouseEvent<HTMLDivElement>) => {
    onContextMenu?.(event);
    if (event.defaultPrevented || disabled || prefersNativeMenu(event.target)) return;
    event.preventDefault();
    if (event.nativeEvent instanceof PointerEvent && event.nativeEvent.pointerType === "touch") return;
    const next = {
      rect: { x: event.clientX, y: event.clientY, width: 0, height: 0 },
      point: true,
      invoker: event.target instanceof Element ? focusTarget(event.target) : null,
    };
    // WebKit can light-dismiss the current popover on release after firing contextmenu.
    if (menuOpen && (event.buttons & 2) !== 0) pendingRightClick.current = next;
    else openAt(next);
  });

  const handlePointerDown = useEvent((event: ReactPointerEvent<HTMLDivElement>) => {
    pendingRightClick.current = null;
    onPointerDown?.(event);
    if (event.defaultPrevented || disabled || event.button !== 0 || prefersNativeMenu(event.target)) return;
    if (event.target instanceof Element && event.target.closest(".metro-context-menu-owner") !== event.currentTarget)
      return;
    if (event.isPrimary && event.pointerType !== "mouse" && event.target instanceof Element) {
      holdContact.current = { target: event.target, pointerId: event.pointerId };
    }
    hold.onPointerDown(event);
  });
  const clearContact = (pointerId: number): void => {
    if (holdContact.current?.pointerId === pointerId) holdContact.current = null;
    if (captureOnOpen.current?.pointerId === pointerId) captureOnOpen.current = null;
  };
  const handlePointerUp = useEvent((event: ReactPointerEvent<HTMLDivElement>) => {
    onPointerUp?.(event);
    hold.onPointerUp(event);
    clearContact(event.pointerId);
    if (event.button !== 2) return;
    const next = pendingRightClick.current;
    pendingRightClick.current = null;
    if (next && !disabled && !event.defaultPrevented) openAt(next);
  });
  const cancelPress = useEvent((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.isPrimary) pendingRightClick.current = null;
    clearContact(event.pointerId);
    if (event.type === "pointerleave") hold.onPointerLeave(event);
    else hold.onPointerCancel(event);
  });
  const handleMenuPointerUp = useEvent((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== capturedPointer.current) return;
    const { currentTarget: menu, pointerId } = event;
    const document = menu.ownerDocument;
    requestAnimationFrame(() => {
      if (capturedPointer.current === pointerId) capturedPointer.current = null;
      if (menu.matches(":popover-open") && document.activeElement === document.body) focusFirstCommand(menu);
    });
  });
  const handleMenuClick = useEvent((event: MouseEvent<HTMLDivElement>) => {
    if (capturedPointer.current === null || event.detail === 0) return;
    const pointer = event.nativeEvent;
    if (pointer instanceof PointerEvent && pointer.pointerId !== capturedPointer.current) return;
    event.preventDefault();
    event.stopPropagation();
  });

  const handleKeyDown = composeHandlers(onKeyDown, (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || prefersNativeMenu(event.target)) return;
    if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
    event.preventDefault();
    const target = event.target instanceof Element ? event.target : event.currentTarget;
    const box = target.getBoundingClientRect();
    openAt({
      rect: { x: box.x, y: box.y, width: box.width, height: box.height },
      point: false,
      invoker: focusTarget(target),
    });
  });

  const menuContent = <MenuContext value={context}>{items}</MenuContext>;

  return (
    <>
      {children !== undefined && (
        <div
          {...props}
          ref={ownerRef}
          className={classes("metro-context-menu-owner", className)}
          data-disabled={disabled || undefined}
          onContextMenu={handleContextMenu}
          onKeyDown={handleKeyDown}
          onPointerDown={handlePointerDown}
          onPointerMove={composeHandlers(onPointerMove, hold.onPointerMove)}
          onPointerUp={handlePointerUp}
          onPointerCancel={composeHandlers(onPointerCancel, cancelPress)}
          onPointerLeave={composeHandlers(onPointerLeave, cancelPress)}
          onClickCapture={composeHandlers(onClickCapture, hold.onClickCapture)}
        >
          {children}
        </div>
      )}
      {phone ? (
        <MetroPortal>
          <div
            ref={popover.ref}
            id={menuId}
            role="menu"
            aria-label={label}
            aria-orientation="vertical"
            tabIndex={-1}
            popover="auto"
            data-platform="phone"
            className="metro-context-menu"
            onKeyDown={keyboard}
            onPointerUp={handleMenuPointerUp}
            onClickCapture={handleMenuClick}
          >
            <div aria-hidden="true" className="metro-context-menu-edge" data-edge="start" />
            <div className="metro-context-menu-list">{menuContent}</div>
            <div aria-hidden="true" className="metro-context-menu-edge" data-edge="end" />
          </div>
        </MetroPortal>
      ) : (
        <>
          {/* The anchor box follows viewport coordinates, so it stays in the portal host, away from transforms. */}
          <MetroPortal>
            <div
              ref={anchorBox}
              aria-hidden="true"
              className="metro-context-menu-anchor"
              style={{ anchorName: anchorId }}
            />
          </MetroPortal>
          <PopupPortal>
            <div
              ref={popover.ref}
              id={menuId}
              role="menu"
              aria-label={label}
              aria-orientation="vertical"
              tabIndex={-1}
              popover="auto"
              data-platform="desktop"
              data-placement={position?.point ? "top" : desktopPlacement[placement]}
              className="metro-popup metro-menu metro-context-menu"
              style={{ positionAnchor: anchorId }}
              onKeyDown={keyboard}
              onPointerUp={handleMenuPointerUp}
              onClickCapture={handleMenuClick}
            >
              {menuContent}
            </div>
          </PopupPortal>
        </>
      )}
    </>
  );
}
