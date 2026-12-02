import { useEffect, useState } from "react";

/** Battery state for the battery indicator. `level` is 0–1. */
export interface BatteryState {
  readonly level: number;
  readonly charging: boolean;
}

/** Network state read from `navigator.onLine` and the Network Information API. */
export interface NetworkState {
  readonly online: boolean;
  /** Connection kind (`connection.type`): only Chrome on Android and ChromeOS report it. */
  readonly type?: string | undefined;
  /** `connection.effectiveType`: slow-2g, 2g, 3g or 4g (Chromium only). */
  readonly effectiveType?: string | undefined;
  /** Round-trip estimate in ms (`connection.rtt`). */
  readonly rtt?: number | undefined;
}

/** Bars shown by the signal indicators (phones draw five). */
export const SIGNAL_BARS = 5;

const slowBars: Readonly<Partial<Record<string, number>>> = { "slow-2g": 1, "2g": 2, "3g": 3 };
const dataLabels: Readonly<Partial<Record<string, string>>> = { "4g": "4G", "3g": "3G", "2g": "E", "slow-2g": "G" };

/**
 * Approximates signal strength in bars from the connection quality the browser estimates. The web exposes no radio
 * signal strength, so this reflects effective throughput: offline 0, slow-2g 1, 2g 2, 3g 3, 4g 4, and 4g with a
 * round trip of 100 ms or less 5. Unknown quality on an online device is read as full strength.
 */
export function signalBars(network: NetworkState): number {
  if (!network.online) return 0;
  if (network.effectiveType === "4g") return network.rtt !== undefined && network.rtt <= 100 ? 5 : 4;
  return slowBars[network.effectiveType ?? ""] ?? SIGNAL_BARS;
}

/** The data connection label phones show next to the signal (4G, 3G, E, G), from the effective type. */
export function dataConnectionLabel(network: NetworkState): string | undefined {
  return network.online ? dataLabels[network.effectiveType ?? ""] : undefined;
}

/**
 * Which radio indicators apply: cellular (signal + data) when the browser reports a cellular connection,
 * Wi‑Fi when it reports wifi, ethernet or nothing (desktop browsers do not report a type).
 */
export function connectionKind(network: NetworkState): "cellular" | "wifi" | "none" {
  if (!network.online) return "none";
  if (network.type === "cellular") return "cellular";
  if (network.type === "none") return "none";
  return "wifi";
}

/**
 * Formats the status bar clock: hours and minutes in the locale's hour cycle without the day period, as the
 * phone status bar shows it ("12:38").
 */
export function formatStatusTime(time: Date, locale?: Intl.LocalesArgument): string {
  const options = { hour: "numeric", minute: "2-digit" } as const;
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat(locale, options);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    format = new Intl.DateTimeFormat(undefined, options);
  }
  const parts = format.formatToParts(time);
  return parts
    .filter((part) => part.type !== "dayPeriod")
    .map((part) => part.value)
    .join("")
    .trim();
}

interface BatteryManagerLike extends EventTarget {
  readonly level: number;
  readonly charging: boolean;
}

function isBatteryManager(value: unknown): value is BatteryManagerLike {
  return (
    value instanceof EventTarget &&
    "level" in value &&
    typeof value.level === "number" &&
    "charging" in value &&
    typeof value.charging === "boolean"
  );
}

/** Live battery state from the Battery Status API (Chromium), or `undefined` where it is unavailable. */
export function useBattery(enabled = true): BatteryState | undefined {
  const [state, setState] = useState<BatteryState>();
  useEffect(() => {
    const getBattery: unknown = Reflect.get(navigator, "getBattery");
    if (!enabled || typeof getBattery !== "function") return;
    let manager: BatteryManagerLike | undefined;
    let active = true;
    const update = (): void => {
      if (active && manager) setState({ level: manager.level, charging: manager.charging });
    };
    const connect = async (): Promise<void> => {
      try {
        const battery: unknown = await Reflect.apply(getBattery, navigator, []);
        if (!isBatteryManager(battery) || !active) return;
        manager = battery;
        update();
        battery.addEventListener("levelchange", update);
        battery.addEventListener("chargingchange", update);
      } catch {
        // Blocked by a permissions policy or an insecure context: the indicator stays hidden.
      }
    };
    void connect();
    return () => {
      active = false;
      manager?.removeEventListener("levelchange", update);
      manager?.removeEventListener("chargingchange", update);
    };
  }, [enabled]);
  return state;
}

interface ConnectionLike extends EventTarget {
  readonly type?: string;
  readonly effectiveType?: string;
  readonly rtt?: number;
}

function readNetwork(): NetworkState {
  const connection = (navigator as Navigator & { connection?: ConnectionLike }).connection;
  return {
    online: navigator.onLine,
    type: connection?.type,
    effectiveType: connection?.effectiveType,
    rtt: connection?.rtt,
  };
}

/** Live network state from `online`/`offline` events and the Network Information API `change` event. */
export function useNetwork(enabled = true): NetworkState {
  const [state, setState] = useState<NetworkState>(() =>
    typeof navigator === "undefined" ? { online: true } : readNetwork(),
  );
  useEffect(() => {
    if (!enabled) return;
    const update = (): void => setState(readNetwork());
    const connection = (navigator as Navigator & { connection?: ConnectionLike }).connection;
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    connection?.addEventListener("change", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      connection?.removeEventListener("change", update);
    };
  }, [enabled]);
  return state;
}

/**
 * The current time, updated at each minute boundary. Pass `fixed` to show a given time instead, or disable
 * updates while the clock is hidden.
 */
export function useClock(fixed?: Date | number, enabled = true): Date {
  const [now, setNow] = useState(() => new Date());
  const live = enabled && fixed === undefined;
  useEffect(() => {
    if (!live) return;
    let timer = 0;
    const tick = (): void => {
      const current = new Date();
      setNow(current);
      timer = window.setTimeout(tick, 60_000 - (current.getTime() % 60_000) + 5);
    };
    const resume = (): void => {
      if (document.hidden) return;
      window.clearTimeout(timer);
      tick();
    };
    tick();
    document.addEventListener("visibilitychange", resume);
    return () => {
      document.removeEventListener("visibilitychange", resume);
      window.clearTimeout(timer);
    };
  }, [live]);
  return fixed === undefined ? now : new Date(fixed);
}
