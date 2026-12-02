import { Icon, MetroPortal, classes, mergeRefs } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { curves, durations, startMotion, useOpenMotion } from "@nmnmcc/metro-motion";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

import { BatteryGlyph, SignalGlyph, WifiGlyph } from "./indicators.js";
import { ProgressIndicator } from "./progress-indicator.js";
import type { ProgressIndicatorProps } from "./progress-indicator.js";
import {
  connectionKind,
  dataConnectionLabel,
  formatStatusTime,
  signalBars,
  useBattery,
  useClock,
  useNetwork,
} from "./status.js";
import type { BatteryState } from "./status.js";

/** Accessible names of the indicators, for localization. */
export interface StatusBarLabels {
  bar: string;
  reveal: string;
  signal: (bars: number, max: number) => string;
  noSignal: string;
  roaming: string;
  wifi: (bars: number, max: number) => string;
  bluetooth: string;
  battery: (percent: number, charging: boolean) => string;
}

/** The default English names of the status bar and its indicators. */
export const statusBarLabels: StatusBarLabels = {
  bar: "Status bar",
  reveal: "Show status indicators",
  signal: (bars, max) => `Signal strength ${bars} of ${max}`,
  noSignal: "No signal",
  roaming: "Roaming",
  wifi: (bars, max) => `Wi-Fi ${bars} of ${max}`,
  bluetooth: "Bluetooth on",
  battery: (percent, charging) => `Battery ${percent}%${charging ? ", charging" : ""}`,
};

/** Props of `StatusBar`. */
export interface StatusBarProps extends Omit<ComponentPropsWithRef<"section">, "children"> {
  /** Whether the bar is shown. `true` by default. */
  visible?: boolean;
  /** At 1 the page starts below the bar; below 1 the bar overlays the page. */
  opacity?: number;
  /** Background; defaults to the page canvas. */
  backgroundColor?: string;
  /** Text and icon color; defaults to the theme text color. */
  foregroundColor?: string;
  /** Progress shown in the bar: status text with running dots, or a thin bar for a known value. */
  progress?: StatusBarProgress;
  /**
   * Shows the clock and active progress until the user taps the bar. For `revealDuration` ms, the system
   * indicators take the place of the progress text while its track stays visible. `true` by default. Set `false`
   * to keep every indicator in view.
   */
  collapsed?: boolean;
  /** How long tapped indicators stay in view. Phones show them for about eight seconds. */
  revealDuration?: number;
  /** Cellular signal bars (0–5). The default is an approximation from the Network Information API; `false` hides it. */
  signal?: number | false;
  /** Data connection label (4G, 3G, H, E, G); `false` hides it. */
  dataConnection?: string | false;
  /** Shows the roaming indicator ("R"). */
  roaming?: boolean;
  /** Wi‑Fi bars (0–5). The default is the network approximation; `false` hides it. */
  wifi?: number | false;
  /** The web has no Bluetooth radio state; set `true` to show the indicator. */
  bluetooth?: boolean;
  /** Battery state. The default is the Battery Status API where available; `false` hides it. */
  battery?: BatteryState | false;
  /** Fixed clock time; defaults to the live clock. `false` hides the clock. */
  time?: Date | number | false;
  /** Locale for the clock. The default is the document language. */
  locale?: string;
  /** Translations of the indicator names; missing entries use `statusBarLabels`. */
  labels?: Partial<StatusBarLabels>;
}

/** Progress shown in the status bar: status text with running dots, or a thin bar for a known value. */
export type StatusBarProgress = Omit<ProgressIndicatorProps, "className">;

/**
 * A phone strip at the top for signal, data connection, roaming, Wi-Fi, Bluetooth, battery, and time. Only
 * the clock shows at first. Tap to show all indicators for about eight seconds. The browser gives values through
 * the Battery Status API, `navigator.onLine`, and the Network Information API. Signal bars estimate bandwidth from
 * the network data. You can set or hide each indicator.
 */
export function StatusBar({
  visible = true,
  opacity = 1,
  backgroundColor,
  foregroundColor,
  progress,
  collapsed = true,
  revealDuration = 8_000,
  signal,
  dataConnection,
  roaming = false,
  wifi,
  bluetooth = false,
  battery,
  time,
  locale,
  labels: labelOverrides,
  className,
  style,
  ref,
  ...props
}: StatusBarProps): ReactElement | null {
  const labels = { ...statusBarLabels, ...labelOverrides };
  const network = useNetwork(visible && (signal === undefined || wifi === undefined || dataConnection === undefined));
  const liveBattery = useBattery(visible && battery === undefined);
  const clock = useClock(time === false ? undefined : time, visible && time !== false);
  const [reveal, setReveal] = useState(0);
  const [element, setElement] = useState<HTMLElement | null>(null);
  const setRef = useMemo(() => mergeRefs(ref, setElement), [ref]);
  const kind = connectionKind(network);
  const bars = signal ?? (kind === "cellular" ? signalBars(network) : false);
  const wifiBars = wifi ?? (kind === "wifi" ? signalBars(network) : false);
  const data = dataConnection ?? (kind === "cellular" ? (dataConnectionLabel(network) ?? false) : false);
  const power = battery ?? liveBattery;
  const showWifi = wifiBars !== false && wifiBars > 0;
  const showProgress = progress !== undefined && progress.visible !== false;
  const canReveal = collapsed && (bars !== false || data !== false || roaming || showWifi || bluetooth || !!power);
  const showAll = !collapsed || (canReveal && reveal > 0);
  const reserveSpace = opacity >= 1;
  const indicatorsId = useId();
  const indicators = useRef<HTMLSpanElement>(null);
  if (reveal && (!visible || !canReveal)) setReveal(0);
  useOpenMotion(indicators, showAll, (node, showing) => {
    const shown = { translate: "0 0" };
    const hidden = { translate: "0 var(--metro-status-bar-offscreen)" };
    return startMotion(node, showing ? [hidden, shown] : [shown, hidden], {
      duration: showing ? durations.standard : 250,
      easing: showing ? curves.decelerate : curves.accelerate,
    });
  });

  useEffect(() => {
    if (!reveal) return;
    const timer = setTimeout(() => setReveal(0), revealDuration);
    return () => clearTimeout(timer);
  }, [reveal, revealDuration]);

  useLayoutEffect(() => {
    const provider = element?.closest<HTMLElement>(".metro-provider");
    if (!element || !provider || !reserveSpace) return;
    const resize = (): void =>
      provider.style.setProperty("--metro-status-bar-inset", `${element.getBoundingClientRect().height}px`);
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    return () => {
      observer.disconnect();
      provider.style.removeProperty("--metro-status-bar-inset");
    };
  }, [element, reserveSpace]);

  if (!visible) return null;
  const language = locale ?? (typeof document === "undefined" ? undefined : document.documentElement.lang || undefined);
  const merged: MetroStyle = {
    ...(backgroundColor === undefined ? {} : { "--metro-status-bar-background": backgroundColor }),
    ...(foregroundColor === undefined ? {} : { "--metro-status-bar-foreground": foregroundColor }),
    "--metro-status-bar-opacity": `${Math.min(1, Math.max(0, opacity)) * 100}%`,
    ...style,
  };

  return (
    <MetroPortal>
      <section
        {...props}
        ref={setRef}
        aria-label={props["aria-label"] ?? labels.bar}
        data-collapsible={collapsed || undefined}
        data-reserves-space={reserveSpace || undefined}
        data-revealed={showAll || undefined}
        style={merged}
        className={classes("metro-status-bar", className)}
      >
        {showProgress && <ProgressIndicator {...progress} className="metro-status-bar-progress" />}
        {canReveal && (
          <button
            type="button"
            className="metro-status-bar-reveal"
            aria-label={labels.reveal}
            aria-controls={indicatorsId}
            aria-expanded={showAll}
            onClick={() => setReveal((previous) => previous + 1)}
          />
        )}
        <span
          id={indicatorsId}
          ref={indicators}
          className="metro-status-bar-indicators"
          aria-hidden={!showAll || undefined}
        >
          {bars !== false && (
            <span className="metro-status-bar-item">
              <SignalGlyph bars={bars} />
              <span className="metro-visually-hidden">{bars === 0 ? labels.noSignal : labels.signal(bars, 5)}</span>
            </span>
          )}
          {data !== false && <bdi className="metro-status-bar-item metro-status-bar-data">{data}</bdi>}
          {roaming && (
            <span className="metro-status-bar-item metro-status-bar-data">
              <span aria-hidden="true">R</span>
              <span className="metro-visually-hidden">{labels.roaming}</span>
            </span>
          )}
          {showWifi && (
            <span className="metro-status-bar-item">
              <WifiGlyph />
              <span className="metro-visually-hidden">{labels.wifi(wifiBars, 5)}</span>
            </span>
          )}
          {bluetooth && (
            <span className="metro-status-bar-item">
              <Icon name="bluetooth" className="metro-status-bar-glyph" />
              <span className="metro-visually-hidden">{labels.bluetooth}</span>
            </span>
          )}
          {power && (
            <span className="metro-status-bar-item">
              <BatteryGlyph level={power.level} charging={power.charging} />
              <span className="metro-visually-hidden">
                {labels.battery(Math.round(power.level * 100), power.charging)}
              </span>
            </span>
          )}
        </span>
        {time !== false && !Number.isNaN(clock.getTime()) && (
          <time dateTime={clock.toISOString()} className="metro-status-bar-clock">
            {formatStatusTime(clock, language)}
          </time>
        )}
      </section>
    </MetroPortal>
  );
}
