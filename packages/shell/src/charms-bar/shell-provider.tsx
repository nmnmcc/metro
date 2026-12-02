import {
  createContext,
  useCallback,
  useContext,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Context, ReactElement, ReactNode, RefObject } from "react";

import { createToastQueue } from "../toast/queue.js";
import type { ToastQueue } from "../toast/queue.js";
import type { CharmsPointerState } from "./charms-pointer.js";

/** The five charms, in their order on the bar. */
export type CharmName = "search" | "share" | "start" | "devices" | "settings";
/** The charms in bar order, from top to bottom. */
export const charmNames: readonly CharmName[] = ["search", "share", "start", "devices", "settings"];

export interface SearchPaneSuggestion {
  /** Text shown and, unless `value` is set, searched for. */
  readonly label: string;
  readonly value?: string;
  /** A second line (a result suggestion's detail). */
  readonly detail?: string;
}

export interface SearchHandler {
  /** Placeholder of the search box, such as "Search photos". */
  readonly placeholder?: string;
  /** Suggestions for the text typed so far; `signal` aborts when the text changes. */
  readonly suggest?: (
    query: string,
    signal: AbortSignal,
  ) => readonly SearchPaneSuggestion[] | Promise<readonly SearchPaneSuggestion[]>;
  /** Runs the search (the user pressed Enter, the search button or chose a suggestion). */
  readonly onSearch: (query: string) => void;
}

export interface ShareTarget {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly onShare: (data: ShareData) => void | Promise<void>;
}

export interface ShareHandler {
  /** The content to share: the selection or the content in view. `undefined` when there is none. */
  readonly data: () => ShareData | undefined;
  /** Destinations the app offers in its own share pane, used when the system share sheet is unavailable. */
  readonly targets?: readonly ShareTarget[];
}

export interface DeviceEntry {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly onSelect: () => void;
}

export interface DevicesHandler {
  /** Offers printing through the browser's print dialog. `true` by default. */
  readonly print?: boolean;
  /** Other devices the app can send to (a second screen, a speaker). */
  readonly devices?: readonly DeviceEntry[];
}

export interface SettingsEntry {
  readonly id: string;
  /** A short label such as "Options", "Account" or "About". */
  readonly label: string;
  /** Opens the app's settings flyout for this entry. */
  readonly onSelect: () => void;
}

/** Browser permissions the Settings charm can report. */
export type ShellPermission =
  | "notifications"
  | "geolocation"
  | "camera"
  | "microphone"
  | "persistent-storage"
  | "push"
  | "screen-wake-lock"
  | "midi"
  | "clipboard-read"
  | "clipboard-write";

/** Every permission the Settings charm can report, in the order shown. */
export const permissionNames: readonly ShellPermission[] = [
  "notifications",
  "geolocation",
  "camera",
  "microphone",
  "persistent-storage",
  "push",
  "screen-wake-lock",
  "midi",
  "clipboard-read",
  "clipboard-write",
];

export interface SettingsHandler {
  /** The app's entries, at most seven. */
  readonly entries: readonly SettingsEntry[];
  /** Browser permissions listed under "Permissions", such as `notifications` or `geolocation`. */
  readonly permissions?: readonly ShellPermission[];
}

/** What each charm does for the current page. */
export interface CharmHandlers {
  readonly search?: SearchHandler;
  readonly share?: ShareHandler;
  /** Goes to the start screen (for example the app's home or launcher page). */
  readonly start?: () => void;
  readonly devices?: DevicesHandler;
  readonly settings?: SettingsHandler;
}

/** Text of the charms and panes, for localization. */
export interface ShellLabels {
  charms: string;
  search: string;
  share: string;
  start: string;
  devices: string;
  settings: string;
  searchBox: string;
  searchButton: string;
  suggestions: string;
  nothingToShare: string;
  copyLink: string;
  linkCopied: string;
  /** Feedback when the browser refuses clipboard access. */
  linkCopyFailed?: string;
  print: string;
  noDevices: string;
  permissions: string;
  back: string;
  /** Name of the Close button when a pane takes up most of the viewport. */
  close: string;
  allowed: string;
  blocked: string;
  ask: string;
  unsupported: string;
  allow: string;
  network: string;
  online: string;
  offline: string;
  notifications: string;
  notificationsOn: string;
  hideFor: (hours: number) => string;
  hiddenUntil: (time: string) => string;
  showNotifications: string;
  dateTime: string;
  permissionName: (name: string) => string;
}

/** The default English text of the charms and panes. */
export const shellLabels: ShellLabels = {
  charms: "Charms",
  search: "Search",
  share: "Share",
  start: "Start",
  devices: "Devices",
  settings: "Settings",
  searchBox: "Search",
  searchButton: "Search",
  suggestions: "Suggestions",
  nothingToShare: "There's nothing to share right now.",
  copyLink: "Copy link",
  linkCopied: "Link copied",
  linkCopyFailed: "Couldn't copy the link",
  print: "Print",
  noDevices: "There are no other devices to send to.",
  permissions: "Permissions",
  back: "Back",
  close: "Close",
  allowed: "Allowed",
  blocked: "Blocked",
  ask: "Ask",
  unsupported: "Not available",
  allow: "Allow",
  network: "Network",
  online: "Connected",
  offline: "Not connected",
  notifications: "Notifications",
  notificationsOn: "On",
  hideFor: (hours) => `Hide for ${hours} ${hours === 1 ? "hour" : "hours"}`,
  hiddenUntil: (time) => `Hidden until ${time}`,
  showNotifications: "Show notifications",
  dateTime: "Date and time",
  permissionName: (name) =>
    ({ notifications: "Notifications", geolocation: "Location", camera: "Camera", microphone: "Microphone" })[name] ??
    name.replaceAll("-", " ").replace(/^\w/u, (letter) => letter.toUpperCase()),
};

/** A pane opened from a charm, or the permissions page of Settings. */
export type ShellPane = "search" | "share" | "devices" | "settings" | "permissions";

/** A `search(query)` request. A new object each time, so the same text can be sent twice. */
export interface SearchRequest {
  readonly query: string;
}

export interface ShellState {
  readonly bar: CharmsPointerState;
  readonly pane: ShellPane | null;
  /** The latest `search(query)` request. */
  readonly search?: SearchRequest;
}

export interface ShellContextValue {
  readonly appName: string;
  readonly appIcon: string | undefined;
  readonly labels: ShellLabels;
  readonly toasts: ToastQueue;
  readonly state: ShellState;
  readonly returnFocusRef: RefObject<HTMLElement | null>;
  readonly setState: (update: (state: ShellState) => ShellState) => void;
  readonly handlers: () => CharmHandlers;
  readonly register: (entry: { current: CharmHandlers }) => () => void;
}

export const ShellContext: Context<ShellContextValue | null> = createContext<ShellContextValue | null>(null);

export interface ShellProviderProps {
  /** The app's name, shown under the pane titles. */
  appName: string;
  /** The app's small logo (toasts and panes). */
  appIcon?: string;
  /** Handlers used when no page registers its own with `useCharms`. */
  charms?: CharmHandlers;
  /** The queue toasts are shown from; one is created when left out. */
  toasts?: ToastQueue;
  /** Translations of the charm and pane text; missing entries use `shellLabels`. */
  labels?: Partial<ShellLabels>;
  children?: ReactNode;
}

/**
 * Shell services for an app: the charms (search, share, start, devices, settings) that pages contribute to with
 * `useCharms`, and the toast queue behind `useToasts`. Render `CharmsBar` and `ToastRegion` once inside it.
 */
export function ShellProvider({
  appName,
  appIcon,
  charms,
  toasts,
  labels,
  children,
}: ShellProviderProps): ReactElement {
  const [state, setState] = useState<ShellState>({ bar: { mode: "hidden" }, pane: null });
  const [ownQueue] = useState(createToastQueue);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const stack = useRef<{ current: CharmHandlers }[]>([]);
  const base = useRef(charms ?? {});
  useInsertionEffect(() => {
    base.current = charms ?? {};
  });
  const handlers = useCallback((): CharmHandlers => {
    const sources = [base.current, ...stack.current.map((entry) => entry.current)];
    const search = sources.findLast((source) => source.search)?.search;
    const share = sources.findLast((source) => source.share)?.share;
    const start = sources.findLast((source) => source.start)?.start;
    const devices = sources.findLast((source) => source.devices)?.devices;
    const settings = sources.findLast((source) => source.settings)?.settings;
    return {
      ...(search ? { search } : {}),
      ...(share ? { share } : {}),
      ...(start ? { start } : {}),
      ...(devices ? { devices } : {}),
      ...(settings ? { settings } : {}),
    };
  }, []);
  const register = useCallback((entry: { current: CharmHandlers }) => {
    stack.current = [...stack.current, entry];
    return () => {
      stack.current = stack.current.filter((item) => item !== entry);
    };
  }, []);
  const merged = useMemo(() => ({ ...shellLabels, ...labels }), [labels]);
  const value = useMemo<ShellContextValue>(
    () => ({
      appName,
      appIcon,
      labels: merged,
      toasts: toasts ?? ownQueue,
      state,
      returnFocusRef,
      setState,
      handlers,
      register,
    }),
    [appName, appIcon, merged, toasts, ownQueue, state, handlers, register],
  );
  return <ShellContext value={value}>{children}</ShellContext>;
}

/** Give app code a way to open, close, or switch the charms from its own controls. */
export interface CharmsController {
  /** Whether the full charms bar is open. */
  readonly open: boolean;
  /** The open pane, if any. */
  readonly pane: ShellPane | null;
  /** Opens the charms bar with the clock (like Win+C). Pass the trigger or its event to restore focus. */
  readonly show: (invoker?: HTMLElement | { currentTarget: EventTarget | null }) => void;
  /** Closes the bar and any pane. */
  readonly close: () => void;
  /** Runs a charm directly (like Win+Q, Win+H, Win+K, Win+I). Pass the trigger to restore focus. */
  readonly invoke: (charm: CharmName, invoker?: HTMLElement) => void;
  /**
   * Opens the Search pane with `query` in the box and the caret after it, as typing on Start does. If the pane is
   * already open, its text becomes `query`. Pass the trigger to restore focus.
   */
  readonly search: (query: string, invoker?: HTMLElement) => void;
}

const fallbackQueue = createToastQueue();

/** The shell context; throws outside a ShellProvider. */
export function useShell(): ShellContextValue {
  const shell = useContext(ShellContext);
  if (!shell) throw new Error("Metro: charms need a ShellProvider");
  return shell;
}

/**
 * Registers what the charms do while the calling component is mounted (the page in view wins over earlier
 * ones and over the provider's defaults), and returns a controller for the charms.
 */
export function useCharms(handlers?: CharmHandlers): CharmsController {
  const shell = useShell();
  const entry = useRef<{ current: CharmHandlers }>({ current: handlers ?? {} });
  useInsertionEffect(() => {
    entry.current.current = handlers ?? {};
  });
  const { register } = shell;
  const active = handlers !== undefined;
  useLayoutEffect(() => (active ? register(entry.current) : undefined), [register, active]);
  return useMemo(() => charmsController(shell), [shell]);
}

/** Builds the controller over a shell context. */
export function charmsController(shell: ShellContextValue): CharmsController {
  return {
    open: shell.state.bar.mode === "open",
    pane: shell.state.pane,
    show: (invoker) => showCharms(shell, invoker instanceof HTMLElement ? invoker : invoker?.currentTarget),
    close: () => shell.setState(() => ({ bar: { mode: "hidden" }, pane: null })),
    invoke: (charm, invoker) => invokeCharm(shell, charm, invoker),
    search: (query, invoker) => searchCharm(shell, query, invoker),
  };
}

/** Records the page control that should receive focus when the shell surfaces close. */
export function rememberCharmsFocus(shell: ShellContextValue, invoker?: EventTarget | null): void {
  const target = invoker ?? document.activeElement;
  if (!(target instanceof HTMLElement) || target === document.body || target.closest(".metro-shell-surfaces")) return;
  shell.returnFocusRef.current = target;
  if (invoker && target.isConnected) target.focus({ preventScroll: true });
}

/** Opens the toolbar and dismisses any active pane. */
export function showCharms(shell: ShellContextValue, invoker?: EventTarget | null): void {
  rememberCharmsFocus(shell, invoker);
  shell.setState(() => ({ bar: { mode: "open", pointer: false }, pane: null }));
}

/** Runs a charm: Start calls the app; Share uses the system share sheet when it can; the rest open a pane. */
export function invokeCharm(shell: ShellContextValue, charm: CharmName, invoker?: HTMLElement): void {
  rememberCharmsFocus(shell, invoker);
  const handlers = shell.handlers();
  if (charm === "start") {
    shell.setState(() => ({ bar: { mode: "hidden" }, pane: null }));
    handlers.start?.();
    return;
  }
  if (charm === "share") {
    const data = handlers.share?.data();
    if (data && "share" in navigator && (!("canShare" in navigator) || navigator.canShare(data))) {
      shell.setState(() => ({ bar: { mode: "hidden" }, pane: null }));
      void navigator.share(data).catch(() => {
        // The user closed the share sheet, or it failed: nothing was shared.
      });
      return;
    }
  }
  shell.setState(() => ({ bar: { mode: "hidden" }, pane: charm }));
}

/** Opens the Search pane with `query` as its text. */
export function searchCharm(shell: ShellContextValue, query: string, invoker?: HTMLElement): void {
  rememberCharmsFocus(shell, invoker);
  shell.setState(() => ({ bar: { mode: "hidden" }, pane: "search", search: { query } }));
}

/**
 * The toast queue of the nearest ShellProvider (or a page-wide queue without one): `show` a toast, `hide` it,
 * `mute` pop-ups for a while.
 */
export function useToasts(): ToastQueue {
  return useContext(ShellContext)?.toasts ?? fallbackQueue;
}
