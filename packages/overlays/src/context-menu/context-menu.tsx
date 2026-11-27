import { MetroPortal, classes, composeHandlers, mergeRefs, useMetro, usePressAndHold } from "@nmnmcc/metro-core";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, MouseEvent, ReactElement, ReactNode, RefObject } from "react";
import { MenuContext } from "../menu/menu-context.js";
import { focusMenuEdge, menuItems, useMenuKeyboard } from "../menu/use-menu-keyboard.js";
import { anchorName, domId, screenRect } from "../shared/dom.js";
import { LightSurface } from "../shared/theme-scope.js";
import { usePopoverState } from "../shared/use-popover.js";
import { placePhoneMenu } from "./phone-placement.js";
import { unfoldMenu, zoomOutPage } from "./phone-motion.js";
import type { PageZoom } from "./phone-motion.js";

/** A point (pointer position) or a rectangle (a text selection or an item), in viewport coordinates. */
export interface ContextMenuAnchor {
  readonly x: number;
  readonly y: number;
  readonly width?: number | undefined;
  readonly height?: number | undefined;
}

/** Side of a selection the desktop menu prefers. A pointer point always opens the menu above the point. */
export type ContextMenuPlacement = "above" | "below" | "start" | "end";

/** Metro: a context menu holds at most five commands (METRO.md §5). */
export const contextMenuLimit = 5;

export interface ContextMenuProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  /** `MenuItem`, `MenuCheckboxItem` and `MenuSeparator` elements; at most five commands. */
  items: ReactNode;
  /** Accessible name of the menu, such as "Photo actions". */
  label: string;
  /** The owner: right-click, press-and-hold, Shift+F10 or the Menu key on it opens the menu. */
  children?: ReactNode;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Opens the menu here when `open` is set by the app, such as around a text selection. Defaults to the owner. */
  anchor?: ContextMenuAnchor | undefined;
  /** Side of a selection or of the focused owner the desktop menu prefers. Defaults to `above`. */
  placement?: ContextMenuPlacement | undefined;
  /** Phone: zoom the page out behind the menu. Defaults to `true`. */
  zoom?: boolean | undefined;
  /** Phone: fade the page toward the canvas behind the menu. Defaults to `true`. */
  dim?: boolean | undefined;
  /** Leaves the owner's native behavior alone. */
  disabled?: boolean | undefined;
}

interface Request {
  readonly rect: { x: number; y: number; width: number; height: number };
  readonly point: boolean;
}

const nativeEditing =
  "input, textarea, select, [contenteditable]:not([contenteditable='false']), [data-native-context-menu]";

function prefersNativeMenu(target: EventTarget): boolean {
  return target instanceof Element && target.closest(nativeEditing) !== null;
}

function fromAnchor({ x, y, width, height }: ContextMenuAnchor): Request {
  return { rect: { x, y, width: width ?? 0, height: height ?? 0 }, point: width === undefined && height === undefined };
}

/** Where the menu belongs: the user's gesture, else the app's anchor, else the owner's box. */
function resolveRequest(
  request: Request | null,
  anchor: ContextMenuAnchor | undefined,
  owner: RefObject<HTMLElement | null>,
): Request | null {
  if (request) return request;
  if (anchor) return fromAnchor(anchor);
  const box = owner.current?.getBoundingClientRect();
  return box ? { rect: { x: box.x, y: box.y, width: box.width, height: box.height }, point: false } : null;
}

const desktopPlacement = { above: "top", below: "bottom", start: "start", end: "end" } as const;

/**
 * Metro context menu: local commands for an object or a text selection, opened where the user asked for them.
 * Opens by right-click, by press-and-hold (touch or pen), by Shift+F10 or the Menu key, or by the app at a point or
 * around a selection. Text fields keep the browser's own clipboard menu.
 *
 * - Desktop: a white list just above the pointer or finger (or beside the selection), flipping when there is no room.
 * - Phone: a full-width band below or above the owner that unfolds into view while the page zooms out to 94% and fades
 *   30% toward the canvas; the owner stays lifted at full size. Tapping outside or Back (Esc) closes it.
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
  const pageZoom = useRef<PageZoom | null>(null);
  const releasingZoom = useRef<PageZoom | null>(null);
  const unfolding = useRef<AbortController | null>(null);
  const [request, setRequest] = useState<Request | null>(null);

  const popover = usePopoverState({
    open,
    defaultOpen,
    onOpenChange,
    anchored: !phone,
    onShow: (element) => {
      pageZoom.current?.resume();
      if (!focusMenuEdge(element, "first")) element.focus({ preventScroll: true });
    },
    onBeforeHide: () => pageZoom.current?.reveal(),
    onHide: () => {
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
  const { setOpen } = popover;
  const close = useCallback(() => setOpen(false), [setOpen]);
  const context = useMemo(() => ({ close }), [close]);
  const keyboard = useMenuKeyboard(close);
  const menuRef = useMemo(() => mergeRefs<HTMLDivElement>(popover.ref), [popover.ref]);
  const ownerRef = useMemo(() => mergeRefs(ref, owner), [ref]);

  const openAt = (next: Request): void => {
    setRequest(next);
    setOpen(true);
  };

  // Desktop: move the invisible anchor box to the pointer, the selection or the owner before the menu shows.
  const anchorBox = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const box = anchorBox.current;
    const target = popover.open ? resolveRequest(request, anchor, owner) : null;
    if (!box || !target) return;
    Object.assign(box.style, {
      left: `${target.rect.x}px`,
      top: `${target.rect.y}px`,
      width: `${target.rect.width}px`,
      height: `${target.rect.height}px`,
    });
    const popup = box.parentElement?.querySelector<HTMLElement>(".metro-context-menu");
    if (popup) popup.dataset["placement"] = target.point ? "top" : desktopPlacement[placement];
  }, [anchor, placement, popover.open, request]);

  // Metro limit on the number of commands.
  useEffect(() => {
    if (!popover.open || !popover.element) return;
    const count = menuItems(popover.element).length;
    if (count > contextMenuLimit)
      throw new RangeError(`ContextMenu shows at most ${contextMenuLimit} commands; received ${count}.`);
  }, [popover.element, popover.open]);

  // Phone presentation: place the band, zoom the page out and unfold the menu.
  useEffect(() => {
    const menu = popover.element;
    if (!phone || !popover.open || !menu || !portal || pageZoom.current) return;
    const screen = screenRect(portal);
    const wp = Number(getComputedStyle(menu).getPropertyValue("--metro-wp").replace("px", "")) || 1;
    const target = request ?? (anchor ? fromAnchor(anchor) : null);
    const ownerBox = owner.current?.getBoundingClientRect();
    const point = target?.point ? { x: target.rect.x, y: target.rect.y } : undefined;
    const frame = placePhoneMenu({
      screen,
      menuHeight: menu.getBoundingClientRect().height,
      owner: ownerBox
        ? { top: ownerBox.top, height: ownerBox.height }
        : target
          ? { top: target.rect.y, height: target.rect.height }
          : undefined,
      point,
      landscapeWidth: 480 * wp,
    });
    Object.assign(menu.style, {
      left: `${frame.left}px`,
      top: `${frame.top}px`,
      width: `${frame.width}px`,
      minHeight: `${frame.minHeight}px`,
    });
    Object.assign(menu.dataset, { reversed: String(frame.reversed) });
    const leaving = releasingZoom.current;
    releasingZoom.current = null;
    pageZoom.current = leaving?.resume()
      ? leaving
      : zoomOutPage(owner.current, portal, { zoom, dim, animateEnter: popover.animateEnter });
    if (!popover.animateEnter) return;
    const list = menu.querySelector<HTMLElement>(".metro-context-menu-list");
    const far = menu.querySelector<HTMLElement>(
      `.metro-context-menu-edge[data-edge="${frame.reversed ? "start" : "end"}"]`,
    );
    if (list) {
      const controller = new AbortController();
      unfolding.current = controller;
      void unfoldMenu(menu, list, far, controller.signal);
    }
  }, [anchor, dim, phone, popover.animateEnter, popover.element, popover.open, portal, request, zoom]);

  useEffect(
    () => () => {
      unfolding.current?.abort();
      pageZoom.current?.dispose();
      releasingZoom.current?.dispose();
      pageZoom.current = null;
      releasingZoom.current = null;
    },
    [],
  );

  const hold = usePressAndHold({
    disabled,
    delay: phone ? 1000 : 500,
    onHold: ({ x, y }) => openAt({ rect: { x, y, width: 0, height: 0 }, point: true }),
  });

  const handleContextMenu = composeHandlers(onContextMenu, (event: MouseEvent<HTMLDivElement>) => {
    if (disabled || prefersNativeMenu(event.target)) return;
    event.preventDefault();
    if (popover.open) return;
    openAt({ rect: { x: event.clientX, y: event.clientY, width: 0, height: 0 }, point: true });
  });

  const handleKeyDown = composeHandlers(onKeyDown, (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || prefersNativeMenu(event.target)) return;
    if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
    event.preventDefault();
    const target = event.target instanceof Element ? event.target : event.currentTarget;
    const box = target.getBoundingClientRect();
    openAt({ rect: { x: box.x, y: box.y, width: box.width, height: box.height }, point: false });
  });

  const menuContent = <MenuContext value={context}>{items}</MenuContext>;

  return (
    <>
      {children !== undefined && (
        <div
          {...props}
          ref={ownerRef}
          className={classes("metro-context-menu-owner", className)}
          onContextMenu={handleContextMenu}
          onKeyDown={handleKeyDown}
          onPointerDown={composeHandlers(onPointerDown, hold.onPointerDown)}
          onPointerMove={composeHandlers(onPointerMove, hold.onPointerMove)}
          onPointerUp={composeHandlers(onPointerUp, hold.onPointerUp)}
          onPointerCancel={composeHandlers(onPointerCancel, hold.onPointerCancel)}
          onPointerLeave={composeHandlers(onPointerLeave, hold.onPointerLeave)}
          onClickCapture={composeHandlers(onClickCapture, hold.onClickCapture)}
        >
          {children}
        </div>
      )}
      <MetroPortal>
        {phone ? (
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label={label}
            aria-orientation="vertical"
            tabIndex={-1}
            popover="auto"
            data-platform="phone"
            className="metro-context-menu"
            onKeyDown={keyboard}
          >
            <div aria-hidden="true" className="metro-context-menu-edge" data-edge="start" />
            <div className="metro-context-menu-list">{menuContent}</div>
            <div aria-hidden="true" className="metro-context-menu-edge" data-edge="end" />
          </div>
        ) : (
          <LightSurface enabled>
            <div
              ref={anchorBox}
              aria-hidden="true"
              className="metro-context-menu-anchor"
              style={{ anchorName: anchorId }}
            />
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-label={label}
              aria-orientation="vertical"
              tabIndex={-1}
              popover="auto"
              data-platform="desktop"
              className="metro-popup metro-menu metro-context-menu"
              style={{ positionAnchor: anchorId }}
              onKeyDown={keyboard}
            >
              {menuContent}
            </div>
          </LightSurface>
        )}
      </MetroPortal>
    </>
  );
}
