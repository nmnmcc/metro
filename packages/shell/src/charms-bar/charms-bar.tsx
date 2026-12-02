import { Icon, MetroProvider, useEvent, useHasMetroProvider, useMetroDirection } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import {
  clearMotion,
  curves,
  durations,
  startMotion,
  startPopoverMotion,
  useMotionChange,
  useOpenMotion,
} from "@nmnmcc/metro-motion";
import { useSlidingDialog } from "@nmnmcc/metro-overlays";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";

import { useEdgeSwipe, useLightDismiss, useShellShortcut } from "../internal/hooks.js";
import { BatteryGlyph, WifiGlyph } from "../status-bar/indicators.js";
import { formatStatusTime, useBattery, useClock, useNetwork } from "../status-bar/status.js";
import { CHARMS_WIDTH, nextCharmsState } from "./charms-pointer.js";
import { DevicesPane, PermissionsPane, SearchPane, SettingsPane, SharePane } from "./panes.js";
import { charmNames, invokeCharm, rememberCharmsFocus, showCharms, useShell } from "./shell-provider.js";
import type { CharmName, ShellContextValue, ShellPane } from "./shell-provider.js";

const glyphs: Readonly<Record<CharmName, IconName>> = {
  search: "search",
  share: "share",
  start: "start",
  devices: "devices",
  settings: "settings",
};

/** Props of `CharmsBar`. */
export interface CharmsBarProps {
  /** Pointing at the top or bottom corner of the end edge shows the charms. `true` by default. */
  hotCorners?: boolean;
  /** An inward swipe from the end edge opens the charms. `true` by default. */
  edgeGestures?: boolean;
  /**
   * Win+C opens the charms; Win+Q, Win+H, Win+K and Win+I run Search, Share, Devices and Settings. On Apple
   * platforms the same letters work with Control+Shift (⌃⇧C, ⌃⇧I, …). `true` by default.
   */
  shortcuts?: boolean;
  /** A fixed time for the clock (tests and screenshots); defaults to the live clock. */
  time?: Date | number;
  /** Locale of the clock and date; defaults to the document language. */
  locale?: string;
  /** Clock for "Hide notifications for…"; defaults to `Date.now`. */
  now?: () => number;
}

function viewport(): { left: number; top: number; width: number; height: number } {
  const { clientWidth, clientHeight } = document.documentElement;
  return { left: 0, top: 0, width: clientWidth, height: clientHeight };
}

function supportedLocale(locale: string | undefined): string | undefined {
  if (!locale) return undefined;
  try {
    return Intl.getCanonicalLocales(locale)[0];
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return undefined;
  }
}

function onBarKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled)"));
  const focused = event.currentTarget.ownerDocument.activeElement;
  const index = items.findIndex((item) => item === focused);
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? items.length - 1
        : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  items[next]?.focus();
  event.preventDefault();
}

/** The date and time panel shown with the charms, at the bottom of the start edge. */
function Clock({
  time,
  locale,
  label,
  open,
}: {
  time: Date;
  locale: string | undefined;
  label: string;
  open: boolean;
}): ReactElement {
  const network = useNetwork(open);
  const battery = useBattery(open);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(time);
  const date = new Intl.DateTimeFormat(locale, { month: "long", day: "numeric" }).format(time);
  return (
    <section aria-label={label} className="metro-charms-clock-content">
      <span className="metro-charms-clock-status" aria-hidden="true">
        {network.online && <WifiGlyph />}
        {battery && <BatteryGlyph level={battery.level} charging={battery.charging} />}
      </span>
      <time dateTime={time.toISOString()} className="metro-charms-clock-time">
        {formatStatusTime(time, locale)}
      </time>
      <span className="metro-charms-clock-date">
        <span>{weekday}</span>
        <span>{date}</span>
      </span>
    </section>
  );
}

/**
 * The charms: Search, Share, Start, Devices and Settings on a black strip at the end edge (the left edge in
 * right-to-left languages), with the large date and time panel at the bottom of the start edge.
 *
 * Pointing at the top or bottom corner of the end edge shows the charm icons; moving along the edge opens the bar,
 * which closes when the pointer leaves it. An inward swipe from the end edge or Win+C opens it until the user
 * picks a charm, taps elsewhere or presses Escape. Search, Share (without a system share sheet), Devices and
 * Settings open their panes from the same edge. Render it once inside a ShellProvider.
 */
export function CharmsBar({
  hotCorners = true,
  edgeGestures = true,
  shortcuts = true,
  time,
  locale,
  now = Date.now,
}: CharmsBarProps): ReactElement {
  const shell = useShell();
  const dir = useMetroDirection();
  const Surface = useHasMetroProvider() ? "div" : MetroProvider;
  const { state, setState, labels, returnFocusRef } = shell;
  const bar = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLDivElement>(null);
  const [pane, setPane] = useState<HTMLDialogElement | null>(null);
  const [displayedPane, setDisplayedPane] = useState(state.pane);
  const [focusedCharm, setFocusedCharm] = useState<CharmName>("search");
  const focusedPane = useRef<ShellPane | null>(null);
  const afterPaneExit = useRef<(() => void) | null>(null);
  const titleId = useId();
  const requestedLocale = locale ?? (typeof document === "undefined" ? undefined : document.documentElement.lang);
  const language = useMemo(() => supportedLocale(requestedLocale), [requestedLocale]);
  const mode = displayedPane ? "hidden" : state.bar.mode;
  const clockTime = useClock(time, mode === "open");
  const validClock = !Number.isNaN(clockTime.getTime());
  const clockOpen = mode === "open" && validClock;
  const explicit = mode === "open" && state.bar.mode === "open" && !state.bar.pointer;
  const hasStart = shell.handlers().start !== undefined;
  const tabStop = focusedCharm === "start" && !hasStart ? "search" : focusedCharm;

  const restoreFocus = useEvent((surface: HTMLElement) => {
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    const { activeElement, body } = surface.ownerDocument;
    if (target?.isConnected && (activeElement === body || surface.contains(activeElement))) {
      target.focus({ preventScroll: true });
    }
  });
  const rememberPointerFocus = useEvent(() => rememberCharmsFocus(shell));
  const openBar = (): void => showCharms(shell);
  const closeShell = (): void => {
    setState(() => ({ bar: { mode: "hidden" }, pane: null }));
  };
  const closeThen = (action: () => void): void => {
    afterPaneExit.current = action;
    closeShell();
  };
  const run = (charm: CharmName): void => invokeCharm(shell, charm);
  if (state.pane && state.pane !== displayedPane) setDisplayedPane(state.pane);

  useShellShortcut("c", openBar, shortcuts);
  useShellShortcut("q", () => run("search"), shortcuts);
  useShellShortcut("h", () => run("share"), shortcuts);
  useShellShortcut("k", () => run("devices"), shortcuts);
  useShellShortcut("i", () => run("settings"), shortcuts);
  useEdgeSwipe(["end"], openBar, { enabled: edgeGestures, dir });
  useLightDismiss(bar, {
    open: explicit,
    keep: ".metro-charms-clock",
    onDismiss(reason) {
      if (reason === "outside") returnFocusRef.current = null;
      closeShell();
    },
  });

  // Hot corners: follow the mouse along the end edge.
  useEffect(() => {
    const hidePointerBar = (): void => {
      setState((current) =>
        current.bar.mode === "hint" || (current.bar.mode === "open" && current.bar.pointer)
          ? { ...current, bar: { mode: "hidden" } }
          : current,
      );
    };
    if (!hotCorners) {
      hidePointerBar();
      return;
    }
    const move = (event: PointerEvent): void => {
      if (event.pointerType !== "mouse") return;
      const point = { x: event.clientX, y: event.clientY };
      const bounds = viewport();
      const width = bar.current?.offsetWidth ?? 0;
      setState((current) => {
        if (current.pane) return current;
        const next = nextCharmsState(current.bar, point, bounds, dir, width > 0 ? width : CHARMS_WIDTH);
        return next === current.bar ? current : { ...current, bar: next };
      });
    };
    const leave = (event: PointerEvent): void => {
      if (event.pointerType !== "mouse" || event.relatedTarget) return;
      hidePointerBar();
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      document.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [hotCorners, dir, setState]);

  useOpenMotion(
    clock,
    clockOpen,
    (element, opening) => startPopoverMotion(element, opening, { exitDuration: durations.quick }),
    (open) => {
      if (!open && clock.current) clearMotion(clock.current);
    },
  );

  // Bar and clock are manual popovers in the top layer.
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return;
    const shown = element.matches(":popover-open");
    if (mode !== "hidden" && !shown) element.showPopover();
    if (mode === "hidden" && shown && !displayedPane) restoreFocus(element);
    const panel = clock.current;
    if (panel) {
      const clockShown = panel.matches(":popover-open");
      if (clockOpen && !clockShown) panel.showPopover();
      if (!clockOpen && clockShown) panel.hidePopover();
    }
    if (explicit && !element.contains(document.activeElement)) {
      element.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
    } else if (mode === "open" && !explicit) {
      rememberPointerFocus();
    }
  }, [clockOpen, displayedPane, explicit, mode, rememberPointerFocus, restoreFocus]);

  useMotionChange(
    bar,
    mode,
    (element, next, previous) => {
      element.toggleAttribute("data-exiting-hint", next === "hidden" && previous === "hint");
      const outside = dir === "rtl" ? "-100% 0" : "100% 0";
      const rest = "0 0";
      return startMotion(
        element,
        [
          {
            translate: previous === "hidden" && next === "open" ? outside : rest,
            opacity: previous === "hidden" && next === "hint" ? 0 : 1,
            backgroundColor: previous === "open" ? "var(--metro-canvas)" : "transparent",
          },
          {
            translate: next === "hidden" && previous === "open" ? outside : rest,
            opacity: next === "hidden" && previous === "hint" ? 0 : 1,
            backgroundColor: next === "open" ? "var(--metro-canvas)" : "transparent",
          },
        ],
        {
          duration: next === "open" && previous === "hidden" ? durations.standard : durations.quick,
          easing: next === "hidden" ? curves.accelerate : curves.decelerate,
          fill: next === "hidden" ? "forwards" : "none",
        },
      );
    },
    (next) => {
      if (next !== "hidden") return;
      const element = bar.current;
      if (!element) return;
      element.hidePopover();
      delete element.dataset["exitingHint"];
      clearMotion(element);
    },
  );

  const dialog = useSlidingDialog(pane, {
    open: state.pane !== null,
    onDismiss: closeShell,
    onExited() {
      setDisplayedPane(null);
      if (pane && state.bar.mode !== "open") restoreFocus(pane);
      const action = afterPaneExit.current;
      afterPaneExit.current = null;
      action?.();
    },
  });

  useLayoutEffect(() => {
    if (state.pane || state.bar.mode === "open") afterPaneExit.current = null;
    if (!state.pane) {
      focusedPane.current = null;
      return;
    }
    if (!pane?.open || focusedPane.current === state.pane) return;
    const returningToSettings = focusedPane.current === "permissions" && state.pane === "settings";
    focusedPane.current = state.pane;
    const target = returningToSettings
      ? pane.querySelector<HTMLElement>("[data-metro-charms-permissions]")
      : pane.querySelector<HTMLElement>("[data-metro-charms-primary], .metro-charms-entry");
    if (!returningToSettings) pane.scrollTo({ top: 0, behavior: "instant" });
    (target ?? pane.querySelector<HTMLElement>("h2"))?.focus({ preventScroll: !returningToSettings });
  }, [pane, state.bar.mode, state.pane]);

  return (
    <Surface dir={dir} className="metro-shell-surfaces">
      <div
        ref={bar}
        popover="manual"
        role="toolbar"
        aria-orientation="vertical"
        aria-label={labels.charms}
        aria-hidden={mode !== "open"}
        tabIndex={-1}
        data-mode={mode}
        inert={mode !== "open"}
        className="metro-charms metro-theme--dark"
        onKeyDown={onBarKeyDown}
        onFocus={() => {
          if (state.bar.mode !== "open" || !state.bar.pointer) return;
          setState((current) =>
            current.bar.mode === "open" && current.bar.pointer
              ? { ...current, bar: { mode: "open", pointer: false } }
              : current,
          );
        }}
        onBlur={(event) => {
          const target = event.relatedTarget;
          if (!explicit || !target || event.currentTarget.contains(target)) return;
          returnFocusRef.current = null;
          setState((current) =>
            current.bar.mode === "open" && current.pane === null ? { ...current, bar: { mode: "hidden" } } : current,
          );
        }}
      >
        {charmNames.map((charm) => (
          <button
            key={charm}
            type="button"
            tabIndex={charm === tabStop ? 0 : -1}
            disabled={charm === "start" && !hasStart}
            className="metro-charm"
            onFocus={() => setFocusedCharm(charm)}
            onClick={() => run(charm)}
          >
            <span className="metro-charm-glyph">
              <Icon name={glyphs[charm]} />
            </span>
            <span className="metro-charm-label">{labels[charm]}</span>
          </button>
        ))}
      </div>
      <div
        ref={clock}
        aria-hidden={!clockOpen}
        inert={!clockOpen}
        popover="manual"
        className="metro-charms-clock metro-theme--dark"
      >
        {validClock && <Clock time={clockTime} locale={language} label={labels.dateTime} open={clockOpen} />}
      </div>
      {/* No `inert` prop: the panel binding owns `inert` during the exit, and a React-owned value would come back on reopen. */}
      <dialog {...dialog} ref={setPane} aria-labelledby={titleId} className="metro-charms-pane">
        <PaneContent
          pane={state.pane ?? displayedPane}
          shell={shell}
          close={closeShell}
          closeThen={closeThen}
          titleId={titleId}
          now={now}
          locale={language}
        />
      </dialog>
    </Surface>
  );
}

function PaneContent({
  pane,
  shell,
  close,
  closeThen,
  titleId,
  now,
  locale,
}: {
  pane: ShellPane | null;
  shell: ShellContextValue;
  close: () => void;
  closeThen: (action: () => void) => void;
  titleId: string;
  now: () => number;
  locale: string | undefined;
}): ReactElement | null {
  const setPane = (next: "settings" | "permissions"): void => shell.setState((current) => ({ ...current, pane: next }));
  switch (pane) {
    case "search":
      return <SearchPane shell={shell} close={close} titleId={titleId} />;
    case "share":
      return <SharePane shell={shell} close={close} titleId={titleId} />;
    case "devices":
      return <DevicesPane shell={shell} close={close} closeThen={closeThen} titleId={titleId} />;
    case "settings":
      return (
        <SettingsPane
          shell={shell}
          close={close}
          closeThen={closeThen}
          titleId={titleId}
          now={now}
          locale={locale}
          openPermissions={() => setPane("permissions")}
        />
      );
    case "permissions":
      return <PermissionsPane shell={shell} close={close} titleId={titleId} back={() => setPane("settings")} />;
    case null:
      return null;
  }
}
