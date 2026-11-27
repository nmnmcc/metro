import { IconButton } from "@nmnmcc/metro-controls";
import {
  MetroPortal,
  classes,
  useControllableState,
  useEvent,
  useMetroDirection,
  useMetroPlatform,
} from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { clearMotion, curves, startPanelMotion, startMotion, useEnterTransition } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { Children, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { HTMLAttributes, KeyboardEvent, ReactElement, ReactNode, Ref, RefObject } from "react";
import { useOverflow } from "./use-overflow.js";
import { isDevelopment, useEdgeSwipe, useLightDismiss, useWindowsShortcut } from "../internal/hooks.js";
import { CommandContext } from "./command-context.js";
import type { CommandHost } from "./command-context.js";
import { AppBarButton, AppBarMenuItem, AppBarSeparator } from "./commands.js";
import { OverflowMenu } from "./overflow-menu.js";

/** Most commands an app bar should hold (METRO.md §5 App Bar Rule 4). */
export const MAX_APP_BAR_COMMANDS = 10;
/** Most buttons a phone bar shows; the rest move into its menu. */
export const MAX_PHONE_BAR_BUTTONS = 4;

export interface AppBarProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "title" | "defaultValue"> {
  /** The bar element: a `<dialog>` popover on desktop, a `<div>` on phones. */
  ref?: Ref<HTMLElement>;
  /** Accessible name of the bar (and of its trigger, unless `triggerLabel` is set). */
  label: string;
  /** Edge the bar is attached to. Defaults to `bottom`. */
  edge?: "top" | "bottom";
  /**
   * Commands that are always available, laid out from the end edge (Rule 1) — or from the start edge in a
   * top navigation bar. `AppBarMenuItem` children always go into the "…" menu. Commands that do not fit move
   * into the menu from the last one, in order.
   */
  children?: ReactNode;
  /** Selection and other contextual commands at the far start edge (Rule 2). They overflow last. */
  start?: ReactNode;
  /** Status next to the start commands, announced politely ("2 selected"). */
  status?: ReactNode;
  /** The New / Add / Compose command at the far end edge (Rule 3). It never moves into the menu. */
  create?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /**
   * Stays open while the user works elsewhere; it closes only by its trigger, a right-click, Win+Z, an edge
   * swipe, Escape or a command. A bar that is not sticky closes when the user interacts outside it.
   */
  sticky?: boolean;
  /** Narrow buttons without visible labels. Bars narrower than 500 px are always compact. */
  compact?: boolean;
  /** Blank canvas whose right-click (or context menu key) toggles the bar (Rule 6). */
  canvasRef?: RefObject<HTMLElement | null>;
  /** Inward swipes from the top or bottom screen edge toggle the bar. Defaults to `true`. */
  edgeGestures?: boolean;
  /** Win+Z toggles the bar where the host passes the shortcut to the page. Defaults to `true`. */
  shortcut?: boolean;
  /** Pads the page by the open bar's size (`--metro-bar-{edge}-inset` on the provider). */
  reserveSpace?: boolean;
  /** Moves focus into the bar when it opens. Defaults to `true`; turn it off when a selection opens the bar. */
  focusOnOpen?: boolean;
  /** Where focus returns when the bar closes; defaults to the control that opened it (Rule 6). */
  restoreFocusTo?: () => HTMLElement | null;
  /** Shows the focusable entry point that opens the bar (Rule 6). Defaults to `true` on desktop. */
  trigger?: boolean;
  triggerLabel?: string;
  triggerClassName?: string;
  /** Adds a Close command with this label (desktop). */
  closeLabel?: string;
  /** Name of the "…" button and menu. Defaults to "More options". */
  moreLabel?: string;
  /** Phone: the closed bar shows only the thin ellipsis strip instead of its buttons. */
  minimized?: boolean;
  /** Phone: bar opacity. At 1 the page is laid out above the bar; below 1 the bar overlays the page. */
  opacity?: number;
  /** Phone: whether the bar is shown. Defaults to `true`. */
  visible?: boolean;
}

interface Partitioned {
  readonly commands: ReactNode[];
  readonly menu: ReactNode[];
}

function partition(nodes: ReactNode): Partitioned {
  const commands: ReactNode[] = [];
  const menu: ReactNode[] = [];
  for (const node of Children.toArray(nodes)) {
    if (isValidElement(node) && node.type === AppBarMenuItem) menu.push(node);
    else commands.push(node);
  }
  return { commands, menu };
}

const isSeparator = (node: ReactNode): boolean => isValidElement(node) && node.type === AppBarSeparator;

function keyOf(node: ReactNode, index: number): string {
  return isValidElement(node) && node.key !== null ? node.key : String(index);
}

function MeasureGroup({ name, nodes }: { name: string; nodes: readonly ReactNode[] }): ReactElement {
  return (
    <div data-measure={name}>
      {nodes.map((node, index) => (
        <span
          key={keyOf(node, index)}
          data-separator={isSeparator(node) || undefined}
          className="metro-app-bar-measure-item"
        >
          {node}
        </span>
      ))}
    </div>
  );
}

/** The inert copy of the commands used to measure overflow. */
function Measure({
  innerRef,
  host,
  start,
  end,
  pinned,
  more,
  className,
}: {
  innerRef: Ref<HTMLDivElement>;
  host: CommandHost;
  start: readonly ReactNode[];
  end: readonly ReactNode[];
  pinned: readonly ReactNode[];
  more: ReactNode;
  className: string;
}): ReactElement {
  return (
    <div ref={innerRef} aria-hidden="true" inert className={className}>
      <CommandContext value={{ ...host, mode: "measure" }}>
        <MeasureGroup name="start" nodes={start} />
        <MeasureGroup name="end" nodes={end} />
        <MeasureGroup name="pinned" nodes={pinned} />
        <span data-measure="more">{more}</span>
      </CommandContext>
    </div>
  );
}

/** Moves focus between a toolbar's buttons with the arrow keys, Home and End. */
function onToolbarKeyDown(event: KeyboardEvent<HTMLElement>): void {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button, a[href]")).filter(
    (item) => !item.matches(":disabled") && item.getClientRects().length > 0,
  );
  const index = items.findIndex((item) => item === document.activeElement);
  if (index < 0) return;
  const forward = (event.key === "ArrowRight") !== (getComputedStyle(event.currentTarget).direction === "rtl");
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? items.length - 1
        : (index + (forward ? 1 : -1) + items.length) % items.length;
  items[next]?.focus();
  event.preventDefault();
}

/** Publishes the bar's size on the provider so pages can keep their last row clear of it (Rule 5). */
function useReservedSpace(element: RefObject<HTMLElement | null>, edge: "top" | "bottom", active: boolean): void {
  useLayoutEffect(() => {
    const panel = element.current;
    const provider = panel?.closest<HTMLElement>(".metro-provider");
    if (!panel || !provider || !active) return;
    const property = `--metro-bar-${edge}-inset`;
    const resize = (): void => provider.style.setProperty(property, `${panel.offsetHeight}px`);
    const observer = new ResizeObserver(resize);
    observer.observe(panel);
    resize();
    return () => {
      observer.disconnect();
      provider.style.removeProperty(property);
    };
  }, [element, edge, active]);
}

const FOCUSABLE = "button:not(:disabled), a[href], [tabindex]:not([tabindex='-1'])";

/**
 * An app bar: commands at the top or bottom edge that appear when the user asks for them.
 *
 * On desktop it is a manual popover that slides in from its edge on request — its trigger, a right-click on
 * the canvas, Win+Z or an inward edge swipe, all of which toggle every app bar together — and closes on light
 * dismiss unless `sticky`. Buttons show a round glyph above a label; commands that do not fit the width move
 * into the "…" menu. Focus returns to where the user was (METRO.md §5).
 *
 * On phones it is the persistent bar at the bottom of the page: up to four round glyph buttons and an
 * ellipsis that expands the bar to show lowercase labels and the menu items; `open` is the expanded state.
 */
export function AppBar({
  label,
  edge = "bottom",
  children,
  start,
  status,
  create,
  open,
  defaultOpen = false,
  onOpenChange,
  sticky = false,
  compact = false,
  canvasRef,
  edgeGestures = true,
  shortcut = true,
  reserveSpace = false,
  focusOnOpen = true,
  restoreFocusTo,
  trigger = true,
  triggerLabel,
  triggerClassName,
  closeLabel,
  moreLabel = "More options",
  minimized = false,
  opacity = 1,
  visible = true,
  className,
  style,
  ref,
  ...props
}: AppBarProps): ReactElement {
  const phone = useMetroPlatform() === "phone";
  const dir = useMetroDirection();
  const id = useId();
  const [isOpen, setOpen] = useControllableState({ value: open, defaultValue: defaultOpen, onChange: onOpenChange });
  const animateEnter = useEnterTransition(isOpen);
  const bar = useRef<HTMLElement | null>(null);
  const measure = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const currentOpen = useEvent(() => isOpen);
  const desktopIntent = useRef<{ open: boolean; edge: "top" | "bottom" } | null>(null);
  const returnFocus = useEvent(() => restoreFocusTo?.() ?? origin.current);

  const startGroup = partition(start);
  const endGroup = partition(children);
  const pinned = Children.toArray(create);
  const menuItems = [...startGroup.menu, ...endGroup.menu];
  const startCommands = phone ? startGroup.commands.filter((node) => !isSeparator(node)) : startGroup.commands;
  const endCommands = phone ? endGroup.commands.filter((node) => !isSeparator(node)) : endGroup.commands;
  const layout = useOverflow(bar, measure, {
    maxVisible: phone ? MAX_PHONE_BAR_BUTTONS : undefined,
    moreAlways: phone || menuItems.length > 0,
  });
  const shownStart = startCommands.slice(0, layout.start);
  const shownEnd = endCommands.slice(0, layout.end);
  const overflowStart = startCommands.slice(layout.start).filter((node) => !isSeparator(node) || !phone);
  const overflowEnd = endCommands.slice(layout.end);

  const toggleFromHost = (): void => {
    if (!currentOpen()) origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(!currentOpen());
  };
  const desktop = !phone;
  useWindowsShortcut("z", toggleFromHost, desktop && shortcut);
  useEdgeSwipe(["top", "bottom"], toggleFromHost, { enabled: desktop && edgeGestures, dir });
  useLightDismiss(bar, {
    open: isOpen,
    outside: phone || !sticky,
    keep: ".metro-app-bar, .metro-app-bar-trigger",
    onDismiss: (reason) => {
      if (phone && reason === "escape" && bar.current?.contains(document.activeElement)) moreRef.current?.focus();
      setOpen(false);
    },
  });

  // Right-click (or the context menu key) on the blank canvas toggles the bar.
  useEffect(() => {
    const canvas = canvasRef?.current;
    if (!canvas || !desktop) return;
    let wasOpen = false;
    const down = (event: PointerEvent): void => {
      if (event.button === 2) wasOpen = currentOpen();
    };
    const context = (event: MouseEvent): void => {
      if (event.defaultPrevented || event.target !== canvas) return;
      event.preventDefault();
      const close = wasOpen || currentOpen();
      wasOpen = false;
      if (!close) origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(!close);
    };
    canvas.addEventListener("pointerdown", down, true);
    canvas.addEventListener("contextmenu", context);
    return () => {
      canvas.removeEventListener("pointerdown", down, true);
      canvas.removeEventListener("contextmenu", context);
    };
  }, [canvasRef, desktop, setOpen, currentOpen]);

  // Desktop: the bar is a manual popover in the top layer; focus moves in on open and back on close.
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element || phone || typeof element.showPopover !== "function") return;
    return () => {
      desktopIntent.current = null;
      clearMotion(element);
    };
  }, [phone]);
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element || phone || typeof element.showPopover !== "function") return;
    if (desktopIntent.current?.open === isOpen && desktopIntent.current.edge === edge) return;
    const intent = { open: isOpen, edge };
    desktopIntent.current = intent;
    const shown = element.matches(":popover-open");
    if (isOpen) {
      if (!shown) {
        element.showPopover();
        if (focusOnOpen) (element.querySelector<HTMLElement>(FOCUSABLE) ?? element).focus({ preventScroll: true });
      }
      if (animateEnter) startPanelMotion(element, edge, true);
    } else if (shown) {
      element.querySelector<HTMLElement>(".metro-app-bar-menu:popover-open")?.hidePopover();
      void (async () => {
        const closing = startPanelMotion(element, edge, false);
        if (!(await closing.finished) || desktopIntent.current !== intent) return;
        const active = document.activeElement;
        const hadFocus = !active || active === document.body || element.contains(active);
        element.hidePopover();
        clearMotion(element);
        if (hadFocus) {
          const target = returnFocus();
          const destination = target?.isConnected && !target.matches(":disabled") ? target : triggerRef.current;
          destination?.focus({ preventScroll: true });
        }
        origin.current = null;
      })();
    }
  }, [animateEnter, edge, focusOnOpen, isOpen, phone, returnFocus]);

  useReservedSpace(bar, edge, phone ? visible && opacity >= 1 && !isOpen : reserveSpace && isOpen);

  // Phone: the bar slides up as it expands and back down before its expanded content goes away.
  const [collapsing, setCollapsing] = useState(false);
  const expandedView = isOpen || collapsing;
  const lastHeight = useRef(0);
  const wasExpanded = useRef(isOpen);
  const phonePlayback = useRef<MotionPlayback | null>(null);
  useLayoutEffect(
    () => () => {
      phonePlayback.current?.cancel();
      phonePlayback.current = null;
    },
    [phone],
  );
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element || !phone) return;
    const sign = edge === "bottom" ? 1 : -1;
    if (isOpen && !wasExpanded.current) {
      const delta = element.offsetHeight - lastHeight.current;
      if (lastHeight.current > 0 && delta > 0) {
        const opening = startMotion(element, [{ translate: `0 ${sign * delta}px` }, { translate: "0 0" }], {
          duration: 333,
          easing: curves.decelerate,
        });
        phonePlayback.current?.cancel();
        phonePlayback.current = opening;
      } else {
        phonePlayback.current?.cancel();
        phonePlayback.current = null;
      }
    } else if (!isOpen && wasExpanded.current) {
      setCollapsing(true);
    }
    wasExpanded.current = isOpen;
    if (!isOpen && !collapsing) lastHeight.current = element.offsetHeight;
  }, [isOpen, phone, edge, collapsing]);
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element || !phone || isOpen || !collapsing) return;
    if (lastHeight.current === 0) {
      setCollapsing(false);
      return;
    }
    const delta = Math.max(0, element.offsetHeight - lastHeight.current);
    const closing = startMotion(
      element,
      [{ translate: "0 0" }, { translate: `0 ${(edge === "bottom" ? 1 : -1) * delta}px` }],
      {
        duration: 250,
        easing: curves.accelerate,
        fill: "forwards",
      },
    );
    phonePlayback.current?.cancel();
    phonePlayback.current = closing;
    void (async () => {
      if (!(await closing.finished) || phonePlayback.current !== closing || currentOpen()) return;
      setCollapsing(false);
    })();
  }, [collapsing, currentOpen, edge, isOpen, phone]);
  useLayoutEffect(() => {
    if (!isOpen && !collapsing) {
      phonePlayback.current?.cancel();
      phonePlayback.current = null;
    }
  }, [isOpen, collapsing]);

  useEffect(() => {
    if (!isOpen || phone || !isDevelopment()) return;
    const total = startCommands.length + endCommands.length + pinned.length + menuItems.length;
    if (total > MAX_APP_BAR_COMMANDS) {
      console.warn(
        `Metro: an app bar should hold at most ${MAX_APP_BAR_COMMANDS} commands (METRO.md §5 App Bar Rule 4); found ${total}. Group related commands in a flyout.`,
      );
    }
  });

  const invoked = (keepOpen: boolean): void => {
    if (phone) setOpen(false);
    else if (!keepOpen && !sticky) setOpen(false);
  };
  const setRef = (node: HTMLElement | null): (() => void) | undefined => {
    bar.current = node;
    if (typeof ref === "function") {
      const cleanup = ref(node);
      return typeof cleanup === "function" ? cleanup : undefined;
    }
    if (ref) ref.current = node;
    return undefined;
  };
  const statusNode = status !== undefined && status !== null && status !== false && (
    <output className="metro-app-bar-status">{status}</output>
  );

  if (phone) {
    const host: CommandHost = { mode: "phone", compact: false, invoked };
    const collapsed = minimized && !expandedView;
    const menu = [...overflowStart, ...overflowEnd];
    const merged: MetroStyle = {
      "--metro-app-bar-opacity": `${Math.round(Math.min(1, Math.max(0, opacity)) * 100)}%`,
      ...style,
    };
    return (
      <MetroPortal>
        <div
          {...props}
          ref={setRef}
          hidden={!visible}
          data-edge={edge}
          data-minimized={minimized || undefined}
          data-expanded={expandedView || undefined}
          style={merged}
          className={classes("metro-app-bar-phone", className)}
        >
          {statusNode}
          <div
            role="toolbar"
            tabIndex={-1}
            aria-label={label}
            className="metro-app-bar-phone-row"
            onKeyDown={onToolbarKeyDown}
          >
            <div className="metro-app-bar-phone-buttons" hidden={collapsed}>
              <CommandContext value={host}>
                {shownStart}
                {shownEnd}
                {pinned}
              </CommandContext>
            </div>
            <button
              ref={moreRef}
              type="button"
              aria-label={moreLabel}
              aria-expanded={isOpen}
              aria-controls={`${id}-menu`}
              className="metro-app-bar-ellipsis"
              onClick={() => setOpen(!isOpen)}
            >
              <span aria-hidden="true" className="metro-app-bar-dots">
                <span />
                <span />
                <span />
              </span>
            </button>
          </div>
          <fieldset
            id={`${id}-menu`}
            aria-label={moreLabel}
            hidden={!expandedView}
            className="metro-app-bar-phone-menu"
          >
            <CommandContext value={{ ...host, mode: "phone-menu" }}>
              {menu}
              {menuItems}
            </CommandContext>
          </fieldset>
          <Measure
            innerRef={measure}
            host={host}
            start={startCommands}
            end={endCommands}
            pinned={pinned}
            more={<span className="metro-app-bar-ellipsis" />}
            className="metro-app-bar-measure metro-app-bar-phone-buttons"
          />
        </div>
      </MetroPortal>
    );
  }

  const host: CommandHost = { mode: "bar", compact, invoked };
  const menu = [
    ...overflowEnd,
    ...(overflowEnd.length > 0 && overflowStart.length > 0 ? [<AppBarSeparator key="metro-end-start" />] : []),
    ...overflowStart,
    ...((overflowEnd.length > 0 || overflowStart.length > 0) && menuItems.length > 0
      ? [<AppBarSeparator key="metro-commands-menu" />]
      : []),
    ...menuItems,
  ];
  return (
    <>
      {trigger && (
        <IconButton
          ref={triggerRef}
          icon={edge === "top" ? "menu" : "more"}
          label={triggerLabel ?? label}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-controls={id}
          className={classes("metro-app-bar-trigger", triggerClassName)}
          onClick={(event) => {
            if (!isOpen) origin.current = event.currentTarget;
            setOpen(!isOpen);
          }}
        />
      )}
      <dialog
        {...props}
        ref={setRef}
        id={id}
        popover="manual"
        aria-label={label}
        data-edge={edge}
        data-sticky={sticky || undefined}
        data-reserve={reserveSpace || undefined}
        data-compact={compact || undefined}
        style={style}
        className={classes("metro-app-bar", className)}
      >
        <CommandContext value={host}>
          <div className="metro-app-bar-start">
            {shownStart}
            {statusNode}
            {edge === "top" && shownEnd}
          </div>
          <div className="metro-app-bar-end">
            {closeLabel !== undefined && (
              <AppBarButton icon="close" label={closeLabel} onClick={() => setOpen(false)} />
            )}
            {edge === "bottom" && shownEnd}
            {layout.more && (
              <OverflowMenu label={moreLabel} edge={edge} compact={compact} invoked={invoked}>
                {menu}
              </OverflowMenu>
            )}
            {pinned}
          </div>
        </CommandContext>
        <Measure
          innerRef={measure}
          host={host}
          start={startCommands}
          end={[
            ...(closeLabel === undefined ? [] : [<AppBarButton key="metro-close" icon="close" label={closeLabel} />]),
            ...endCommands,
          ]}
          pinned={pinned}
          more={<AppBarButton icon="more" label={moreLabel} />}
          className="metro-app-bar-measure"
        />
      </dialog>
    </>
  );
}
