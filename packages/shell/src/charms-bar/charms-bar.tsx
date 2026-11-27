import { Icon, MetroProvider, useMetro } from "@nmnmcc/metro-core";
import type { Accent, IconName } from "@nmnmcc/metro-core";
import {
  curves,
  durations,
  startMotion,
  startPopoverMotion,
  useMotionChange,
  useOpenMotion,
} from "@nmnmcc/metro-motion";
import { useSlidingDialog } from "@nmnmcc/metro-overlays";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";
import { useEdgeSwipe, useLightDismiss, useWindowsShortcut } from "../internal/hooks.js";
import { BatteryGlyph, WifiGlyph } from "../status-bar/indicators.js";
import { formatStatusTime, useBattery, useClock, useNetwork } from "../status-bar/status.js";
import { nextCharmsState } from "./charms-pointer.js";
import { DevicesPane, PermissionsPane, SearchPane, SettingsPane, SharePane } from "./panes.js";
import { charmNames, invokeCharm, useShell } from "./shell-provider.js";
import type { CharmName, ShellContextValue, ShellPane } from "./shell-provider.js";

const glyphs: Readonly<Record<CharmName, IconName>> = {
  search: "search",
  share: "share",
  start: "start",
  devices: "devices",
  settings: "settings",
};

export interface CharmsBarProps {
  /** Pointing at the top or bottom corner of the end edge shows the charms. Defaults to `true`. */
  hotCorners?: boolean;
  /** An inward swipe from the end edge opens the charms. Defaults to `true`. */
  edgeGestures?: boolean;
  /** Win+C opens the charms; Win+Q, Win+H, Win+K and Win+I run Search, Share, Devices and Settings. Defaults to `true`. */
  shortcuts?: boolean;
  /** A fixed time for the clock (tests and screenshots); defaults to the live clock. */
  time?: Date | number;
  /** Locale of the clock and date; defaults to the document language. */
  locale?: string;
  /** Time source for "Hide notifications for…"; defaults to `Date.now`. */
  now?: () => number;
}

function viewport(): { left: number; top: number; width: number; height: number } {
  return { left: 0, top: 0, width: document.documentElement.clientWidth, height: window.innerHeight };
}

/** The date and time panel shown with the charms, at the bottom of the start edge. */
function Clock({ time, locale, label }: { time: Date; locale: string | undefined; label: string }): ReactElement {
  const network = useNetwork();
  const battery = useBattery();
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(time);
  const date = new Intl.DateTimeFormat(locale, { month: "long", day: "numeric" }).format(time);
  return (
    <div role="group" aria-label={label} className="metro-charms-clock-content">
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
    </div>
  );
}

/** Reads the page's accent so the dark charms surfaces keep it. */
function usePageAccent(): Accent | undefined {
  const { portal } = useMetro();
  const [accent, setAccent] = useState<Accent | undefined>(undefined);
  useLayoutEffect(() => {
    const provider = portal?.closest<HTMLElement>(".metro-provider");
    const value = provider ? getComputedStyle(provider).getPropertyValue("--metro-accent").trim() : "";
    if (value.startsWith("#")) setAccent(value as Accent);
  }, [portal]);
  return accent;
}

/**
 * The charms: Search, Share, Start, Devices and Settings on a black bar at the end edge (the left edge in
 * right-to-left languages), with the large date and time panel at the bottom of the start edge.
 *
 * Pointing at the top or bottom corner of the end edge shows the charm glyphs; moving along the edge opens
 * the bar, which closes when the pointer leaves it. An inward swipe from the end edge or Win+C opens it until
 * the user picks a charm, taps elsewhere or presses Escape. Search, Share (without a system share sheet),
 * Devices and Settings open their panes from the same edge. Render it once inside a ShellProvider.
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
  const environment = useMetro();
  const { dir } = environment;
  const accent = usePageAccent();
  const { state, setState, labels } = shell;
  const bar = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLDivElement>(null);
  const [pane, setPane] = useState<HTMLDialogElement | null>(null);
  const [displayedPane, setDisplayedPane] = useState(state.pane);
  const origin = useRef<HTMLElement | null>(null);
  const restorePaneFocus = useRef(false);
  const titleId = useId();
  const clockTime = useClock(time);
  const language = locale ?? (document.documentElement.lang || undefined);
  const mode = state.bar.mode;
  const explicit = state.bar.mode === "open" && !state.bar.pointer;

  const remember = (): void => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && !bar.current?.contains(active) && !pane?.contains(active)) {
      origin.current = active;
    }
  };
  const openBar = (): void => {
    remember();
    setState((current) => ({ ...current, bar: { mode: "open", pointer: false } }));
  };
  const closeAll = (restore: boolean): void => {
    setState(() => ({ bar: { mode: "hidden" }, pane: null }));
    if (restore) requestAnimationFrame(() => origin.current?.focus({ preventScroll: true }));
  };
  const run = (charm: CharmName): void => {
    remember();
    invokeCharm(shell, charm);
  };
  const closePane = (): void => {
    restorePaneFocus.current = true;
    closeAll(false);
  };
  if (state.pane && state.pane !== displayedPane) setDisplayedPane(state.pane);

  useWindowsShortcut("c", openBar, shortcuts);
  useWindowsShortcut("q", () => run("search"), shortcuts);
  useWindowsShortcut("h", () => run("share"), shortcuts);
  useWindowsShortcut("k", () => run("devices"), shortcuts);
  useWindowsShortcut("i", () => run("settings"), shortcuts);
  useEdgeSwipe(["end"], openBar, { enabled: edgeGestures, dir });
  useLightDismiss(bar, {
    open: explicit,
    keep: ".metro-charms-clock",
    onDismiss: (reason) => closeAll(reason === "escape"),
  });

  // Hot corners: follow the mouse along the end edge.
  useEffect(() => {
    if (!hotCorners) return;
    const move = (event: PointerEvent): void => {
      if (event.pointerType !== "mouse") return;
      const point = { x: event.clientX, y: event.clientY };
      setState((current) => {
        if (current.pane) return current;
        const next = nextCharmsState(current.bar, point, viewport(), dir);
        return next === current.bar ? current : { ...current, bar: next };
      });
    };
    const leave = (event: PointerEvent): void => {
      if (event.pointerType !== "mouse" || event.relatedTarget) return;
      // The pointer left the window, possibly through the corner: keep a hint only if it was there.
      setState((current) =>
        current.bar.mode === "open" && current.bar.pointer ? { ...current, bar: { mode: "hidden" } } : current,
      );
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      document.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [hotCorners, dir, setState]);

  useMotionChange(bar, mode, (element, next, previous) => {
    const outside = dir === "rtl" ? "-100% 0" : "100% 0";
    const rest = "0 0";
    return startMotion(
      element,
      [
        {
          translate: previous === "hidden" && next === "open" ? outside : rest,
          opacity: previous === "hidden" && next === "hint" ? 0 : 1,
          backgroundColor: previous === "open" ? "var(--metro-surface)" : "transparent",
        },
        {
          translate: next === "hidden" && previous === "open" ? outside : rest,
          opacity: next === "hidden" && previous === "hint" ? 0 : 1,
          backgroundColor: next === "open" ? "var(--metro-surface)" : "transparent",
        },
      ],
      {
        duration: next === "open" && previous === "hidden" ? durations.standard : durations.quick,
        easing: next === "hidden" ? curves.accelerate : curves.decelerate,
        fill: next === "hidden" ? "forwards" : "none",
      },
    );
  });
  useOpenMotion(clock, mode === "open", (element, opening) => startPopoverMotion(element, opening));

  // Bar and clock are manual popovers in the top layer.
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return;
    const shown = element.matches(":popover-open");
    if (mode !== "hidden" && !shown) element.showPopover();
    if (mode === "hidden" && shown) element.hidePopover();
    const panel = clock.current;
    if (panel) {
      const clockShown = panel.matches(":popover-open");
      if (mode === "open" && !clockShown) panel.showPopover();
      if (mode !== "open" && clockShown) panel.hidePopover();
    }
    if (explicit && !element.contains(document.activeElement)) {
      element.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    }
  }, [mode, explicit]);

  const dialog = useSlidingDialog(pane, {
    open: state.pane !== null,
    onDismiss: closePane,
    onExited() {
      setDisplayedPane(null);
      if (!restorePaneFocus.current) return;
      restorePaneFocus.current = false;
      origin.current?.focus({ preventScroll: true });
    },
  });

  const onBarKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled)"));
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? items.length - 1
          : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
    event.preventDefault();
  };

  return (
    <MetroProvider
      dir={dir}
      theme="dark"
      platform={environment.platform}
      {...(accent === undefined ? {} : { accent })}
      className="metro-shell-dark"
    >
      <div
        ref={bar}
        popover="manual"
        role="toolbar"
        aria-orientation="vertical"
        aria-label={labels.charms}
        data-mode={mode}
        className="metro-charms"
        onKeyDown={onBarKeyDown}
      >
        {charmNames.map((charm) => (
          <button
            key={charm}
            type="button"
            tabIndex={mode === "open" ? 0 : -1}
            disabled={charm === "start" && shell.handlers().start === undefined}
            className="metro-charm"
            onClick={() => run(charm)}
          >
            <span className="metro-charm-glyph">
              <Icon name={glyphs[charm]} />
            </span>
            <span className="metro-charm-label">{labels[charm]}</span>
          </button>
        ))}
      </div>
      <div ref={clock} popover="manual" className="metro-charms-clock">
        <Clock time={clockTime} locale={language} label={labels.dateTime} />
      </div>
      <dialog {...dialog} ref={setPane} aria-labelledby={titleId} className="metro-charms-pane">
        <PaneContent pane={state.pane ?? displayedPane} shell={shell} close={closePane} titleId={titleId} now={now} />
      </dialog>
    </MetroProvider>
  );
}

function PaneContent({
  pane,
  shell,
  close,
  titleId,
  now,
}: {
  pane: ShellPane | null;
  shell: ShellContextValue;
  close: () => void;
  titleId: string;
  now: () => number;
}): ReactElement | null {
  const setPane = (next: "settings" | "permissions"): void => shell.setState((current) => ({ ...current, pane: next }));
  switch (pane) {
    case "search":
      return <SearchPane shell={shell} close={close} titleId={titleId} />;
    case "share":
      return <SharePane shell={shell} close={close} titleId={titleId} />;
    case "devices":
      return <DevicesPane shell={shell} close={close} titleId={titleId} />;
    case "settings":
      return (
        <SettingsPane
          shell={shell}
          close={close}
          titleId={titleId}
          now={now}
          openPermissions={() => setPane("permissions")}
        />
      );
    case "permissions":
      return <PermissionsPane shell={shell} close={close} titleId={titleId} back={() => setPane("settings")} />;
    default:
      return null;
  }
}
