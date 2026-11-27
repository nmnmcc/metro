import { IconButton } from "@nmnmcc/metro-controls";
import {
  MetroPortal,
  classes,
  composeHandlers,
  mergeRefs,
  useControllableState,
  useEvent,
  useMetroDirection,
  useMetroPlatform,
} from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import {
  clearMotion,
  createMotionController,
  curves,
  startPanelMotion,
  startMotion,
  useEnterTransition,
} from "@nmnmcc/metro-motion";
import { Tooltip } from "@nmnmcc/metro-overlays";
import type { TooltipTriggerProps } from "@nmnmcc/metro-overlays";
import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { HTMLAttributes, KeyboardEvent, ReactElement, ReactNode, Ref, RefObject } from "react";
import { useOverflow } from "./use-overflow.js";
import { isDevelopment, useEdgeSwipe, useLightDismiss, useWindowsShortcut } from "../internal/hooks.js";
import { CommandContext } from "./command-context.js";
import type { CommandHost } from "./command-context.js";
import { AppBarButton, AppBarMenuItem, AppBarSeparator, AppBarToggleButton } from "./commands.js";
import type { AppBarToggleButtonProps } from "./commands.js";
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

function useCommandToggles(
  start: readonly ReactNode[],
  end: readonly ReactNode[],
  pinned: readonly ReactNode[],
): readonly [ReactNode[], ReactNode[], ReactNode[]] {
  const [values, setValues] = useState<ReadonlyMap<string, boolean>>(() => new Map());
  const present = new Set<string>();
  const bind = (nodes: readonly ReactNode[], group: string): ReactNode[] =>
    nodes.map((node, index) => {
      if (
        !isValidElement<AppBarToggleButtonProps>(node) ||
        node.type !== AppBarToggleButton ||
        node.props.checked !== undefined
      ) {
        return node;
      }
      const key = `${group}:${keyOf(node, index)}`;
      present.add(key);
      return cloneElement(node, {
        checked: values.get(key) ?? node.props.defaultChecked ?? false,
        onCheckedChange(checked) {
          setValues((current) => new Map(current).set(key, checked));
          node.props.onCheckedChange?.(checked);
        },
      });
    });
  const groups = [bind(start, "start"), bind(end, "end"), bind(pinned, "pinned")] as const;
  const current = [...values].filter(([key]) => present.has(key));
  if (current.length !== values.size) setValues(new Map(current));
  return groups;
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

/** Moves focus between visible bar commands with the arrow keys, Home and End. */
function onToolbarKeyDown(event: KeyboardEvent<HTMLElement>): void {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button, a[href]")).filter(
    (item) =>
      !item.matches(":disabled, [aria-disabled='true']") &&
      !item.closest("[role='menu'], [inert]") &&
      item.getClientRects().length > 0,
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
function useReservedSpace(panel: HTMLElement | null, edge: "top" | "bottom", active: boolean): void {
  useLayoutEffect(() => {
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
  }, [panel, edge, active]);
}

const FOCUSABLE = ":is(button, a[href], [tabindex]):not(:disabled, [aria-disabled='true'], [tabindex='-1'])";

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
  const [barElement, setBarElement] = useState<HTMLElement | null>(null);
  const setRef = useMemo(() => mergeRefs(bar, setBarElement, ref), [ref]);
  const measure = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const currentOpen = useEvent(() => isOpen);
  const desktopIntent = useRef<{ open: boolean; edge: "top" | "bottom" } | null>(null);
  const returnFocus = useEvent(() => restoreFocusTo?.() ?? origin.current);

  const startGroup = partition(start);
  const endGroup = partition(children);
  const menuItems = [startGroup.menu, endGroup.menu];
  const menuItemCount = startGroup.menu.length + endGroup.menu.length;
  const [startCommands, endCommands, pinned] = useCommandToggles(
    phone ? startGroup.commands.filter((node) => !isSeparator(node)) : startGroup.commands,
    phone ? endGroup.commands.filter((node) => !isSeparator(node)) : endGroup.commands,
    Children.toArray(create),
  );
  const closeCommand = !phone && closeLabel !== undefined && (
    <AppBarButton key="metro-close" icon="close" label={closeLabel} keepOpen onClick={() => setOpen(false)} />
  );
  const layout = useOverflow(barElement, measure, {
    maxVisible: phone ? MAX_PHONE_BAR_BUTTONS : undefined,
    moreAlways: phone || menuItemCount > 0,
  });
  const shownStart = startCommands.slice(0, layout.start);
  const shownEnd = endCommands.slice(0, layout.end);
  const overflowStart = startCommands.slice(layout.start);
  const overflowEnd = endCommands.slice(layout.end);

  const toggleFromHost = (source: EventTarget | null): void => {
    const next = !currentOpen();
    if (next) origin.current = source instanceof HTMLElement ? source : null;
    setOpen(next);
  };
  const desktop = !phone;
  useWindowsShortcut("z", (event) => toggleFromHost(event.target), desktop && shortcut);
  useEdgeSwipe(["top", "bottom"], () => toggleFromHost(document.activeElement), {
    enabled: desktop && edgeGestures,
    dir,
  });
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
    if (!element || element !== barElement || phone || typeof element.showPopover !== "function") return;
    return () => {
      desktopIntent.current = null;
      clearMotion(element);
    };
  }, [barElement, phone]);
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element || element !== barElement || phone || typeof element.showPopover !== "function") return;
    const previous = desktopIntent.current;
    if (previous?.open === isOpen && previous.edge === edge) return;
    const intent = { open: isOpen, edge };
    desktopIntent.current = intent;
    const shown = element.matches(":popover-open");
    if (isOpen) {
      if (!shown) {
        // A dialog popover runs native autofocus steps even when opened non-modally.
        element.inert = !focusOnOpen || props.inert === true;
        element.showPopover();
      }
      element.inert = props.inert ?? false;
      if (focusOnOpen && !element.inert && (!shown || previous?.open === false)) {
        (element.querySelector<HTMLElement>(FOCUSABLE) ?? element).focus({ preventScroll: true });
      }
      if (animateEnter) startPanelMotion(element, edge, true);
    } else if (shown) {
      const { activeElement, body } = element.ownerDocument;
      const hadFocus = !activeElement || activeElement === body || element.contains(activeElement);
      element.querySelector<HTMLElement>(".metro-app-bar-menu:popover-open")?.hidePopover();
      if (hadFocus) {
        const target = returnFocus();
        const destination =
          target?.isConnected && !target.matches(":disabled") && !target.closest("[inert]")
            ? target
            : triggerRef.current;
        destination?.focus({ preventScroll: true });
      }
      element.inert = true;
      void (async () => {
        const closing = startPanelMotion(element, edge, false);
        if (!(await closing.finished) || desktopIntent.current !== intent) return;
        element.hidePopover();
        clearMotion(element);
        origin.current = null;
      })();
    }
  }, [animateEnter, barElement, edge, focusOnOpen, isOpen, phone, props.inert, returnFocus]);

  const [retainMenu, setRetainMenu] = useState(isOpen);
  if (phone && visible && isOpen && !retainMenu) setRetainMenu(true);
  else if ((!phone || !visible) && retainMenu) setRetainMenu(false);
  const expandedView = isOpen || retainMenu;
  const phoneMenu = useRef<HTMLFieldSetElement>(null);
  const lastHeight = useRef(0);
  const wasExpanded = useRef(isOpen);
  const [phoneMotion] = useState(createMotionController);
  useLayoutEffect(() => {
    if (!barElement || !phone || !visible) return;
    return () => phoneMotion.cancel();
  }, [phone, phoneMotion, barElement, visible]);
  useLayoutEffect(() => {
    const menu = phoneMenu.current;
    if (!barElement || !menu || !phone || !visible) {
      wasExpanded.current = isOpen;
      return;
    }
    if (!isOpen && menu.contains(menu.ownerDocument.activeElement)) moreRef.current?.focus({ preventScroll: true });
    menu.inert = !isOpen;
    if (wasExpanded.current === isOpen) {
      if (!expandedView) {
        phoneMotion.cancel();
        lastHeight.current = barElement.offsetHeight;
      }
      return;
    }
    wasExpanded.current = isOpen;
    const delta = lastHeight.current ? barElement.offsetHeight - lastHeight.current : menu.offsetHeight;
    const outside = { translate: `0 ${(edge === "bottom" ? 1 : -1) * Math.max(0, delta)}px` };
    const rest = { translate: "0 0" };
    const motion = startMotion(barElement, isOpen ? [outside, rest] : [rest, outside], {
      duration: isOpen ? 333 : 250,
      easing: isOpen ? curves.decelerate : curves.accelerate,
      fill: isOpen ? "none" : "forwards",
    });
    phoneMotion.replace(motion, isOpen ? undefined : () => setRetainMenu(false));
  }, [barElement, edge, expandedView, isOpen, phone, phoneMotion, visible]);
  useReservedSpace(barElement, edge, phone ? visible && opacity >= 1 && !expandedView : reserveSpace && isOpen);

  useEffect(() => {
    if (!isOpen || phone || !isDevelopment()) return;
    const total =
      [...startCommands, ...endCommands, ...pinned].filter((command) => !isSeparator(command)).length + menuItemCount;
    if (total > MAX_APP_BAR_COMMANDS) {
      console.warn(
        `Metro: an app bar should hold at most ${MAX_APP_BAR_COMMANDS} commands (METRO.md §5 App Bar Rule 4); found ${total}. Group related commands in a flyout.`,
      );
    }
  });

  const invoked = (keepOpen: boolean): void => {
    if (!keepOpen && (phone || !sticky)) setOpen(false);
  };
  const statusNode = status !== undefined && status !== null && status !== false && (
    <output className="metro-app-bar-status">{status}</output>
  );

  if (phone) {
    const host: CommandHost = { mode: "phone", compact: false, invoked };
    const collapsed = minimized && !expandedView;
    const menu = [overflowStart, overflowEnd];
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
            ref={phoneMenu}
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
    overflowEnd,
    overflowEnd.length > 0 && overflowStart.length > 0 && <AppBarSeparator key="metro-end-start" />,
    overflowStart,
    (overflowEnd.length > 0 || overflowStart.length > 0) && menuItemCount > 0 && (
      <AppBarSeparator key="metro-commands-menu" />
    ),
    menuItems,
  ];
  const toggleLabel = triggerLabel ?? label;
  function renderTrigger(triggerProps: TooltipTriggerProps): ReactElement {
    return (
      <IconButton
        {...triggerProps}
        ref={triggerRef}
        icon={edge === "top" ? "menu" : "more"}
        label={toggleLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={id}
        className={classes("metro-app-bar-trigger", triggerClassName)}
        onClick={(event) => {
          if (!isOpen) origin.current = event.currentTarget;
          setOpen(!isOpen);
        }}
      />
    );
  }
  return (
    <>
      {trigger && <Tooltip content={toggleLabel} disabled={isOpen} trigger={renderTrigger} />}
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
        onKeyDown={composeHandlers(props.onKeyDown, onToolbarKeyDown)}
      >
        <CommandContext value={host}>
          <div className="metro-app-bar-start">
            {shownStart}
            {statusNode}
            {edge === "top" && shownEnd}
          </div>
          <div className="metro-app-bar-end">
            {closeCommand}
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
          end={endCommands}
          pinned={closeCommand ? [closeCommand, ...pinned] : pinned}
          more={<AppBarButton icon="more" label={moreLabel} />}
          className="metro-app-bar-measure"
        />
      </dialog>
    </>
  );
}
