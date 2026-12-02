import { IconButton } from "@nmnmcc/metro-controls";
import {
  MetroContext,
  MetroPortal,
  classes,
  composeHandlers,
  mergeRefs,
  useControllableState,
  useEvent,
  useMediaQuery,
  useMetro,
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
  use,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  HTMLAttributes,
  KeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactElement,
  ReactNode,
  Ref,
  RefObject,
} from "react";

import { isDevelopment, useEdgeSwipe, useLightDismiss, useShellShortcut } from "../internal/hooks.js";
import { AppBarGroupContext, CommandContext } from "./command-context.js";
import type { CommandHost } from "./command-context.js";
import { AppBarButton, AppBarMenuItem, AppBarSeparator, AppBarToggleButton } from "./commands.js";
import type { AppBarToggleButtonProps } from "./commands.js";
import { OverflowMenu } from "./overflow-menu.js";
import { useOverflow } from "./use-overflow.js";

/** Most commands an app bar should hold. */
export const MAX_APP_BAR_COMMANDS = 10;
/** Most buttons a phone bar shows; the rest move into its menu. */
export const MAX_PHONE_BAR_BUTTONS = 4;

export interface AppBarProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "title" | "defaultValue"> {
  /** The bar element: a `<dialog>` popover on desktop, a `<div>` on phones. */
  ref?: Ref<HTMLElement>;
  /** Name that assistive technology reads for the bar (and of its trigger, unless `triggerLabel` is set). */
  label: string;
  /** Edge the bar is attached to. The default is `bottom`. */
  edge?: "top" | "bottom";
  /**
   * Fill of the desktop bar. `chrome` (the default) uses the theme's bar colors. `accent` fills it with the accent
   * color, as in a top navigation bar: labels use the on-accent color, and `AppBarNavItem` tiles take a shade of the
   * accent so they stand apart from the bar.
   */
  appearance?: "chrome" | "accent";
  /**
   * Put commands that are always available at the end edge. Put them at the start edge in a top navigation bar.
   * `AppBarMenuItem` children always go into the "…" menu. If commands do not fit, move them into the menu in
   * order, starting with the last one.
   */
  children?: ReactNode;
  /** Selection and other contextual commands at the far start edge. They overflow last. */
  start?: ReactNode;
  /** Status next to the start commands, announced politely ("2 selected"). */
  status?: ReactNode;
  /** The New / Add / Compose command at the far end edge. It never moves into the menu. */
  create?: ReactNode;
  /**
   * Whether the bar is open (on phones: expanded to show labels and menu items). Inside an `AppBarGroup`, a bar
   * without this prop shares the group's state.
   */
  open?: boolean;
  /** Initial open state when `open` is not controlled. The default is `false`. */
  defaultOpen?: boolean;
  /** Called with the next open state when the user or a host gesture opens or closes the bar. */
  onOpenChange?: (open: boolean) => void;
  /**
   * Stays open while the user works elsewhere; it closes only by its trigger, a right-click, Win+Z, an edge
   * swipe, Escape or a command. A bar that is not sticky closes when the user interacts outside it.
   */
  sticky?: boolean;
  /** Narrow buttons without visible labels. Bars narrower than 500 px are always compact. */
  compact?: boolean;
  /**
   * The canvas whose right-click (or context menu key) toggles the bar. Any target inside it works, tiles and
   * sections included, except text fields, selected text, context menu owners and elements marked
   * `data-native-context-menu`, which keep their own menu. Page handlers run first: a selectable item toggles its
   * selection and the bar then opens. Any other handler that calls `preventDefault()` keeps the event.
   */
  canvasRef?: RefObject<HTMLElement | null>;
  /** Inward swipes from the top or bottom screen edge toggle the bar. `true` by default. */
  edgeGestures?: boolean;
  /**
   * Win+Z toggles the bar where the host passes the shortcut to the page, wherever focus is. On Apple platforms it
   * is Control+Shift+Z (⌃⇧Z). `true` by default.
   */
  shortcut?: boolean;
  /**
   * While the bar is open, sets `--metro-bar-top-inset` or `--metro-bar-bottom-inset` on the nearest
   * `MetroProvider` to the bar's height, so a full-height layout can keep its last row clear of the bar (for
   * example `padding-block-end: var(--metro-bar-bottom-inset, 0px)`). Phone bars always set it while they are fully
   * opaque. `false` by default: a desktop bar normally covers the edge of the canvas.
   */
  reserveSpace?: boolean;
  /** Moves focus into the bar when it opens. The default is `true`; turn it off when a selection opens the bar. */
  focusOnOpen?: boolean;
  /** Where focus returns when the bar closes; defaults to the control that opened it. */
  restoreFocusTo?: () => HTMLElement | null;
  /** Shows the focusable entry point that opens the bar. The default is `true` on desktop. */
  trigger?: boolean;
  /** Name of the trigger button. The default is `label`. */
  triggerLabel?: string;
  /** Class name for the trigger button, to place it on the canvas. */
  triggerClassName?: string;
  /**
   * Where the trigger sits. `inline` (the default) leaves it in the page flow for the app to place. `corner` shows
   * the closed bar as Metro's minimal bar: a small "…" at the end corner of the bar's edge (bottom end for a bottom
   * bar, top end for a top bar). In a narrow window it becomes a thin strip across that edge with the "…" at its
   * end, and pages keep its height clear (`--metro-bar-bottom-inset` or `--metro-bar-top-inset`).
   */
  triggerPlacement?: "inline" | "corner";
  /** Adds a Close command with this label (desktop). */
  closeLabel?: string;
  /** Name of the "…" button and menu. The default is "More options". */
  moreLabel?: string;
  /** Phone: the closed bar shows only the thin ellipsis strip instead of its buttons. */
  minimized?: boolean;
  /** Phone: bar opacity. At 1 the page is laid out above the bar; below 1 the bar overlays the page. */
  opacity?: number;
  /** Phone: whether the bar is shown. `true` by default. */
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
const isHidden = (node: ReactNode): boolean => isValidElement<{ hidden?: boolean }>(node) && node.props.hidden === true;

function menuGroup(nodes: readonly ReactNode[]): ReactNode[] {
  const commands: ReactNode[] = [];
  for (const node of nodes) {
    if (isHidden(node)) continue;
    if (isSeparator(node) && (commands.length === 0 || isSeparator(commands.at(-1)))) continue;
    commands.push(node);
  }
  return isSeparator(commands.at(-1)) ? commands.slice(0, -1) : commands;
}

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

/**
 * The inert copy of the commands used to measure overflow. It has no portal host, so a command's flyout or menu
 * renders only from the visible command.
 */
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
  const environment = useMetro();
  return (
    <div ref={innerRef} aria-hidden="true" inert className={className}>
      <MetroContext value={{ ...environment, portal: null }}>
        <CommandContext value={{ ...host, mode: "measure" }}>
          <MeasureGroup name="start" nodes={start} />
          <MeasureGroup name="end" nodes={end} />
          <MeasureGroup name="pinned" nodes={pinned} />
          <span data-measure="more">{more}</span>
        </CommandContext>
      </MetroContext>
    </div>
  );
}

/** Moves focus between visible bar commands with the arrow keys, Home and End. */
function onToolbarKeyDown(event: KeyboardEvent<HTMLElement>): void {
  if (event.defaultPrevented || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const items = toolbarItems(event.currentTarget);
  const index = items.findIndex((item) => item === event.currentTarget.ownerDocument.activeElement);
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

/** Publishes the bar's size on the provider so pages can keep their last row clear of it. */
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

/**
 * Targets that keep their own context menu: text entry, marked elements, context menu owners, and surfaces above the
 * canvas.
 */
const OWN_CONTEXT_MENU =
  "input, textarea, select, [contenteditable]:not([contenteditable='false']), [data-native-context-menu], .metro-context-menu-owner, dialog, [popover], [role='menu']";

/** Selectable collection items take a right-click to toggle their selection; the bar still opens after them. */
const SELECTABLE_ITEM = "[role='option'][aria-selected], [role='gridcell'][aria-selected], [role='row'][aria-selected]";

function selectableItem(target: EventTarget | null, canvas: HTMLElement): Element | null {
  const item = target instanceof Element ? target.closest(SELECTABLE_ITEM) : null;
  return item && canvas.contains(item) ? item : null;
}

/**
 * A right-click opens the bar from anywhere on the canvas, tiles and sections included, except in text entry, on
 * selected text, or in an element marked `data-native-context-menu`.
 */
function opensFromContextMenu(target: EventTarget | null, canvas: HTMLElement): boolean {
  if (!(target instanceof Element) || !canvas.contains(target)) return false;
  const inside = target.closest(OWN_CONTEXT_MENU);
  if (inside && canvas.contains(inside)) return false;
  const selection = target.ownerDocument.getSelection();
  return !selection || selection.isCollapsed || !selection.containsNode(target, true);
}

const FOCUSABLE = ":is(button, a[href], [tabindex]):not(:disabled, [aria-disabled='true'], [tabindex='-1'])";

function toolbarItems(surface: HTMLElement): HTMLElement[] {
  return Array.from(surface.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (item) => !item.closest("[role='menu'], [inert], [hidden]") && item.checkVisibility({ visibilityProperty: true }),
  );
}

/**
 * An app bar holds commands at a top or bottom edge. Desktop bars are manual popovers that slide in from their
 * edge. A trigger, canvas right-click, Win+Z, or an inward edge swipe can open or close all bars together. An
 * outside action closes the bar unless `sticky` is set. Round icons sit above labels. Commands that do not fit go
 * in the "…" menu. Focus returns when the bar closes.
 *
 * On phones the bar stays at the bottom. It shows up to four round buttons and an ellipsis. The ellipsis opens the
 * bar to show lowercase labels and menu items. The `open` prop sets this expanded state.
 */
export function AppBar({
  label,
  edge = "bottom",
  appearance = "chrome",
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
  triggerPlacement = "inline",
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
  const group = use(AppBarGroupContext);
  const grouped = group !== null && open === undefined;
  const [isOpen, setOpen] = useControllableState({
    value: open ?? group?.open,
    defaultValue: defaultOpen,
    onChange(next) {
      onOpenChange?.(next);
      if (grouped) group.setOpen(next);
    },
  });
  const animateEnter = useEnterTransition(isOpen);
  const bar = useRef<HTMLElement | null>(null);
  const [barElement, setBarElement] = useState<HTMLElement | null>(null);
  const setRef = useMemo(() => mergeRefs(bar, setBarElement, ref), [ref]);
  const measure = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [triggerElement, setTriggerElement] = useState<HTMLButtonElement | null>(null);
  const setTriggerRef = useMemo(() => mergeRefs(triggerRef, setTriggerElement), []);
  const corner = triggerPlacement === "corner";
  const narrow = useMediaQuery("(max-width: 39.99em)");
  const moreRef = useRef<HTMLButtonElement>(null);
  const origin = useRef<HTMLElement | null | undefined>(undefined);
  const getOpener = useEvent(() => (grouped ? group.getOpener() : origin.current));
  const rememberOpener = useEvent((target: HTMLElement | null) => {
    if (grouped) group.rememberOpener(target);
    else origin.current = target;
  });
  const currentOpen = useEvent(() => isOpen);
  const desktopIntent = useRef<{ open: boolean; edge: "top" | "bottom" } | null>(null);
  const returnFocus = useEvent(() => restoreFocusTo?.() ?? getOpener());

  const startGroup = partition(start);
  const endGroup = partition(children);
  const menuItems = [menuGroup(startGroup.menu), menuGroup(endGroup.menu)];
  const menuItemCount = menuItems.reduce((count, items) => count + items.length, 0);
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
    hasStatus: !phone && status !== undefined && status !== null && status !== false,
  });
  const shownStart = startCommands.slice(0, layout.start);
  const shownEnd = endCommands.slice(0, layout.end);
  const overflowStart = menuGroup(startCommands.slice(layout.start));
  const overflowEnd = menuGroup(endCommands.slice(layout.end));

  const toggleFromHost = (source: EventTarget | null, next = !currentOpen()): void => {
    if (next) rememberOpener(source instanceof HTMLElement && source !== source.ownerDocument.body ? source : null);
    setOpen(next);
  };
  const desktop = !phone;
  const swipeStartedOpen = useRef(false);
  useShellShortcut("z", (event) => toggleFromHost(event.target), desktop && shortcut);
  useEdgeSwipe(["top", "bottom"], () => toggleFromHost(document.activeElement, !swipeStartedOpen.current), {
    enabled: desktop && edgeGestures,
    dir,
    // An outside press can already dismiss the bar before a swipe crosses its threshold.
    onStart: () => {
      swipeStartedOpen.current = currentOpen();
    },
  });
  useLightDismiss(bar, {
    open: isOpen && (!phone || visible),
    outside: phone || !sticky,
    keep: ".metro-app-bar, .metro-app-bar-phone, .metro-app-bar-trigger",
    escapeKeep: `.metro-app-bar-trigger[aria-controls="${id}"]`,
    escapeOutside: desktop,
    onDismiss: (reason) => {
      if (phone && reason === "escape" && bar.current?.contains(document.activeElement)) moreRef.current?.focus();
      setOpen(false);
    },
  });

  // Right-click (or the context menu key) on the canvas toggles the bar. The listener sits on the window so it runs
  // after the page's own handlers: a selectable item first toggles its selection, then the bar opens.
  useEffect(() => {
    const canvas = canvasRef?.current;
    const view = canvas?.ownerDocument.defaultView;
    if (!canvas || !view || !desktop) return;
    let wasOpen = false;
    // Window capture runs before the bars' own outside-press dismissal, so this still sees an open bar.
    const down = (event: PointerEvent): void => {
      if (event.button === 2 && event.target instanceof Node && canvas.contains(event.target)) wasOpen = currentOpen();
    };
    const context = (event: MouseEvent): void => {
      const item = selectableItem(event.target, canvas);
      if ((event.defaultPrevented && !item) || !opensFromContextMenu(event.target, canvas)) return;
      event.preventDefault();
      const opened = wasOpen;
      wasOpen = false;
      // A right-click on a selectable item (which its own handler has just selected or cleared) shows the bar. A
      // right-click elsewhere on the canvas toggles it.
      const close = !item && (opened || currentOpen());
      if (!close && !currentOpen()) {
        const { activeElement, body } = canvas.ownerDocument;
        rememberOpener(activeElement instanceof HTMLElement && activeElement !== body ? activeElement : null);
      }
      setOpen(!close);
    };
    view.addEventListener("pointerdown", down, true);
    view.addEventListener("contextmenu", context);
    return () => {
      view.removeEventListener("pointerdown", down, true);
      view.removeEventListener("contextmenu", context);
    };
  }, [canvasRef, desktop, setOpen, currentOpen, rememberOpener]);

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
      if ((!shown || previous?.open === false) && getOpener() === undefined) {
        const { activeElement, body } = element.ownerDocument;
        rememberOpener(activeElement instanceof HTMLElement && activeElement !== body ? activeElement : null);
      }
      if (!shown) {
        // A dialog popover runs native autofocus steps even when opened non-modally.
        element.inert = !focusOnOpen || props.inert === true;
        element.showPopover();
      }
      element.inert = props.inert ?? false;
      if (focusOnOpen && !element.inert && (!shown || previous?.open === false)) {
        (toolbarItems(element)[0] ?? element).focus({ preventScroll: true });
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
      origin.current = undefined;
      element.inert = true;
      void (async () => {
        const closing = startPanelMotion(element, edge, false);
        if (!(await closing.finished) || desktopIntent.current !== intent) return;
        element.hidePopover();
        clearMotion(element);
      })();
    }
  }, [animateEnter, barElement, edge, focusOnOpen, getOpener, isOpen, phone, props.inert, rememberOpener, returnFocus]);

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
    const { activeElement } = menu.ownerDocument;
    if (!isOpen && (menu.contains(activeElement) || (minimized && barElement.contains(activeElement)))) {
      moreRef.current?.focus({ preventScroll: true });
    }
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
  }, [barElement, edge, expandedView, isOpen, minimized, phone, phoneMotion, visible]);
  useReservedSpace(barElement, edge, phone ? visible && opacity >= 1 && !expandedView : reserveSpace && isOpen);
  // The minimal strip of a corner trigger in a narrow window keeps its height clear while the bar is closed.
  useReservedSpace(triggerElement, edge, !phone && trigger && corner && narrow && !(reserveSpace && isOpen));

  useEffect(() => {
    if (!isOpen || phone || !isDevelopment()) return;
    const total =
      [...startCommands, ...endCommands, ...pinned].filter((command) => !isSeparator(command)).length + menuItemCount;
    if (total > MAX_APP_BAR_COMMANDS) {
      console.warn(
        `Metro: an app bar should hold at most ${MAX_APP_BAR_COMMANDS} commands. This bar has ${total}. Group related commands in a flyout.`,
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
        {/* The phone bar is always on screen, so it is a named region: its commands sit inside a landmark. */}
        <section
          aria-label={label}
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
        </section>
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
  const toggleFromTrigger = (event: ReactMouseEvent<HTMLButtonElement>): void => {
    if (!isOpen) rememberOpener(event.currentTarget);
    setOpen(!isOpen);
  };
  function renderTrigger(triggerProps: TooltipTriggerProps): ReactElement {
    if (corner) {
      return (
        <button
          {...triggerProps}
          ref={setTriggerRef}
          type="button"
          aria-label={toggleLabel}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-controls={id}
          data-placement="corner"
          data-edge={edge}
          data-strip={narrow || undefined}
          className={classes("metro-app-bar-trigger", "metro-app-bar-corner", triggerClassName)}
          onClick={toggleFromTrigger}
        >
          <span aria-hidden="true" className="metro-app-bar-dots">
            <span />
            <span />
            <span />
          </span>
        </button>
      );
    }
    return (
      <IconButton
        {...triggerProps}
        ref={triggerRef}
        icon="more"
        label={toggleLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={id}
        className={classes("metro-app-bar-trigger", triggerClassName)}
        onClick={toggleFromTrigger}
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
        data-appearance={appearance === "accent" ? appearance : undefined}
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
