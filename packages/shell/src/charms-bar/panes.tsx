import { Icon, useTask } from "@nmnmcc/metro-core";
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { KeyboardEvent, ReactElement, ReactNode } from "react";

import { notificationPermission, requestNotificationPermission } from "../host/host.js";
import { useNetwork } from "../status-bar/status.js";
import { permissionNames, shellLabels } from "./shell-provider.js";
import type {
  SearchHandler,
  SearchPaneSuggestion,
  ShareHandler,
  ShellContextValue,
  ShellLabels,
  ShellPermission,
} from "./shell-provider.js";

export interface PaneProps {
  shell: ShellContextValue;
  /** Closes the pane and returns focus to the page. */
  close: () => void;
}

/**
 * A pane's header. The Close button is available when the pane takes up most of the viewport. A Settings page
 * shows a Back button before its title on the app's accent band.
 */
function PaneHeader({
  title,
  appName,
  onBack,
  close,
  labels,
  titleId,
}: {
  title: string;
  appName: string;
  onBack?: () => void;
  close?: () => void;
  labels: ShellLabels;
  titleId: string;
}): ReactElement {
  if (onBack) {
    return (
      <header className="metro-charms-pane-header metro-charms-pane-header--page">
        <button
          type="button"
          className="metro-target metro-charms-pane-back"
          aria-label={labels.back}
          data-metro-charms-primary
          onClick={onBack}
        >
          <span className="metro-charms-pane-back-glyph">
            <Icon name="back" />
          </span>
        </button>
        <h2 id={titleId} className="metro-charms-pane-title" tabIndex={-1}>
          {title}
        </h2>
      </header>
    );
  }
  return (
    <header className="metro-charms-pane-header">
      <div>
        <h2 id={titleId} className="metro-charms-pane-title" tabIndex={-1}>
          {title}
        </h2>
        <p className="metro-charms-pane-app">{appName}</p>
      </div>
      {close && (
        <button
          type="button"
          className="metro-target metro-charms-pane-dismiss"
          aria-label={labels.close}
          onClick={close}
        >
          <Icon name="close" />
        </button>
      )}
    </header>
  );
}

/** Moves focus between the suggestions with the arrow keys; Up from the first returns to the box. */
function onSuggestionKeyDown(event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const pane = event.currentTarget.closest(".metro-charms-pane");
  const items = Array.from(pane?.querySelectorAll<HTMLElement>(".metro-charms-suggestion") ?? []);
  const index = items.findIndex((item) => item === document.activeElement);
  event.preventDefault();
  if (event.key === "ArrowDown") items[Math.min(index + 1, items.length - 1)]?.focus();
  else if (index <= 0) pane?.querySelector<HTMLElement>(".metro-charms-search-box")?.focus();
  else items[index - 1]?.focus();
}

/** Search pane: a search box with the app's suggestions for the text typed so far. */
export function SearchPane({ shell, close, titleId }: PaneProps & { titleId: string }): ReactElement {
  const { labels, appName } = shell;
  const handler: SearchHandler | undefined = shell.handlers().search;
  const request = shell.state.search;
  const [query, setQuery] = useState(request?.query ?? "");
  const [appliedRequest, setAppliedRequest] = useState(request);
  const box = useRef<HTMLInputElement>(null);
  if (request !== appliedRequest) {
    setAppliedRequest(request);
    if (request) setQuery(request.query);
  }
  useLayoutEffect(() => {
    // The caret goes after the requested text, so the next key the user types follows it.
    const input = box.current;
    if (request && input) input.setSelectionRange(input.value.length, input.value.length);
  }, [request]);
  const [results, setResults] = useState<{ query: string; items: readonly SearchPaneSuggestion[] }>({
    query: "",
    items: [],
  });
  const listId = useId();
  const suggest = handler?.suggest;

  useEffect(() => {
    if (!suggest || query.trim() === "") return;
    const controller = new AbortController();
    const load = async (): Promise<void> => {
      try {
        const items = await suggest(query, controller.signal);
        if (!controller.signal.aborted) setResults({ query, items: items.slice(0, 5) });
      } catch {
        if (!controller.signal.aborted) setResults({ query, items: [] });
      }
    };
    void load();
    return () => controller.abort();
  }, [query, suggest]);

  const suggestions = query.trim() !== "" && results.query === query ? results.items : [];
  const submit = (value: string): void => {
    if (value.trim() === "") return;
    close();
    handler?.onSearch(value);
  };
  return (
    <>
      <PaneHeader title={labels.search} appName={appName} labels={labels} titleId={titleId} close={close} />
      <search>
        <form
          className="metro-charms-search"
          onSubmit={(event) => {
            event.preventDefault();
            submit(query);
          }}
        >
          <input
            type="search"
            autoComplete="off"
            aria-label={labels.searchBox}
            aria-describedby={suggestions.length > 0 ? listId : undefined}
            placeholder={handler?.placeholder}
            ref={box}
            value={query}
            className="metro-charms-search-box"
            data-metro-charms-primary
            onChange={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={onSuggestionKeyDown}
          />
          <button type="submit" className="metro-target metro-charms-search-button" aria-label={labels.searchButton}>
            <Icon name="search" />
          </button>
        </form>
        <ul id={listId} aria-label={labels.suggestions} className="metro-charms-suggestions">
          {suggestions.map((suggestion) => (
            <li key={`${suggestion.label}\u0000${suggestion.value ?? ""}`}>
              <button
                type="button"
                className="metro-target metro-charms-suggestion"
                onKeyDown={onSuggestionKeyDown}
                onClick={() => submit(suggestion.value ?? suggestion.label)}
              >
                <span>{suggestion.label}</span>
                {suggestion.detail && <span className="metro-charms-suggestion-detail">{suggestion.detail}</span>}
              </button>
            </li>
          ))}
        </ul>
      </search>
    </>
  );
}

/** Share pane (when the system share sheet is unavailable): a preview, Copy link and the app's targets. */
export function SharePane({ shell, close, titleId }: PaneProps & { titleId: string }): ReactElement {
  const { labels, appName } = shell;
  const handler: ShareHandler | undefined = shell.handlers().share;
  const [data] = useState(() => handler?.data());
  const copy = useTask<void>();
  const clipboard = typeof navigator === "undefined" ? undefined : navigator.clipboard;
  const url = data?.url;
  const copyStatus =
    copy.state.status === "success"
      ? labels.linkCopied
      : copy.state.status === "failure"
        ? (labels.linkCopyFailed ?? shellLabels.linkCopyFailed)
        : "";
  return (
    <>
      <PaneHeader title={labels.share} appName={appName} labels={labels} titleId={titleId} close={close} />
      {data ? (
        <>
          <div className="metro-charms-share-preview">
            {data.title && <p className="metro-charms-share-title">{data.title}</p>}
            {data.text && <p>{data.text}</p>}
            {data.url && <p className="metro-charms-share-url">{data.url}</p>}
          </div>
          <ul className="metro-charms-list">
            {url && typeof clipboard?.writeText === "function" && (
              <li>
                <button
                  type="button"
                  className="metro-target metro-charms-entry"
                  onClick={() => {
                    void copy.run(() => clipboard.writeText(url));
                  }}
                >
                  <Icon name="link" />
                  {labels.copyLink}
                </button>
              </li>
            )}
            {handler?.targets?.map((target) => (
              <li key={target.id}>
                <button
                  type="button"
                  className="metro-target metro-charms-entry"
                  onClick={() => {
                    close();
                    void target.onShare(data);
                  }}
                >
                  <span>
                    {target.label}
                    {target.description && <span className="metro-charms-entry-detail">{target.description}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <output className="metro-charms-status">{copyStatus}</output>
        </>
      ) : (
        <p className="metro-charms-message">{labels.nothingToShare}</p>
      )}
    </>
  );
}

/** Devices pane: print through the browser and the app's other devices. */
export function DevicesPane({
  shell,
  close,
  closeThen,
  titleId,
}: PaneProps & { closeThen: (action: () => void) => void; titleId: string }): ReactElement {
  const { labels, appName } = shell;
  const handler = shell.handlers().devices;
  const print = handler?.print ?? true;
  const devices = handler?.devices ?? [];
  return (
    <>
      <PaneHeader title={labels.devices} appName={appName} labels={labels} titleId={titleId} close={close} />
      {print || devices.length > 0 ? (
        <ul className="metro-charms-list">
          {print && (
            <li>
              <button
                type="button"
                className="metro-target metro-charms-entry"
                onClick={() =>
                  closeThen(() => {
                    requestAnimationFrame(() => window.print());
                  })
                }
              >
                <Icon name="print" />
                {labels.print}
              </button>
            </li>
          )}
          {devices.map((device) => (
            <li key={device.id}>
              <button
                type="button"
                className="metro-target metro-charms-entry"
                onClick={() => {
                  close();
                  device.onSelect();
                }}
              >
                <Icon name="devices" />
                <span>
                  {device.label}
                  {device.description && <span className="metro-charms-entry-detail">{device.description}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="metro-charms-message">{labels.noDevices}</p>
      )}
    </>
  );
}

function useMutedUntil(shell: ShellContextValue): number | null {
  const { toasts } = shell;
  return useSyncExternalStore(
    toasts.subscribe,
    () => toasts.getSnapshot().mutedUntil,
    () => null,
  );
}

/** The time notifications come back, in the document language ("3:45 PM"). */
function formatMuteTime(value: number, locale: string | undefined): string {
  return new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

/** Settings pane: the app's entries, Permissions, and the network and notification settings. */
export function SettingsPane({
  shell,
  close,
  closeThen,
  titleId,
  openPermissions,
  now,
  locale,
}: PaneProps & {
  closeThen: (action: () => void) => void;
  titleId: string;
  openPermissions: () => void;
  now: () => number;
  locale: string | undefined;
}): ReactElement {
  const { labels, appName, toasts } = shell;
  const entries = (shell.handlers().settings?.entries ?? []).slice(0, 7);
  const network = useNetwork();
  const mutedUntil = useMutedUntil(shell);
  const notificationActions = useRef<HTMLDivElement>(null);
  const changingMuteRef = useRef<{ until: number | null } | null>(null);
  const setMute = (value: number | null): void => {
    changingMuteRef.current = { until: value };
    toasts.mute(value);
  };
  // Keep focus on the notification actions when the chip the user pressed is replaced.
  useLayoutEffect(() => {
    if (changingMuteRef.current?.until !== mutedUntil) return;
    changingMuteRef.current = null;
    notificationActions.current?.querySelector("button")?.focus();
  }, [changingMuteRef, mutedUntil]);
  return (
    <>
      <PaneHeader title={labels.settings} appName={appName} labels={labels} titleId={titleId} close={close} />
      <ul className="metro-charms-list">
        {entries.map((entry) => (
          <li key={entry.id}>
            <button type="button" className="metro-target metro-charms-entry" onClick={() => closeThen(entry.onSelect)}>
              {entry.label}
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className="metro-target metro-charms-entry"
            data-metro-charms-permissions
            onClick={openPermissions}
          >
            {labels.permissions}
          </button>
        </li>
      </ul>
      <section className="metro-charms-system" aria-label={labels.settings}>
        <p className="metro-charms-system-item">
          <Icon name="wifi" />
          <span>
            {labels.network}
            <span className="metro-charms-entry-detail">{network.online ? labels.online : labels.offline}</span>
          </span>
        </p>
        <div className="metro-charms-system-item">
          <Icon name="notification" />
          <span>
            {labels.notifications}
            <span className="metro-charms-entry-detail">
              {mutedUntil === null ? labels.notificationsOn : labels.hiddenUntil(formatMuteTime(mutedUntil, locale))}
            </span>
          </span>
        </div>
        <div ref={notificationActions} className="metro-charms-system-actions">
          {mutedUntil === null ? (
            [1, 3, 8].map((hours) => (
              <button
                key={hours}
                type="button"
                className="metro-target metro-charms-chip"
                onClick={() => setMute(now() + hours * 3_600_000)}
              >
                {labels.hideFor(hours)}
              </button>
            ))
          ) : (
            <button type="button" className="metro-target metro-charms-chip" onClick={() => setMute(null)}>
              {labels.showNotifications}
            </button>
          )}
        </div>
      </section>
    </>
  );
}

type PermissionView = "granted" | "denied" | "prompt" | "unsupported";

async function queryPermission(name: ShellPermission): Promise<PermissionView> {
  if (name === "notifications") {
    const state = notificationPermission();
    return state === "default" ? "prompt" : state;
  }
  try {
    // The DOM typings list only some permission names (camera and microphone are missing), so call `query` untyped.
    // The browser rejects names it does not know, which reads as "unsupported".
    const query: unknown = Reflect.get(navigator.permissions, "query");
    if (typeof query !== "function") return "unsupported";
    const status: unknown = await Reflect.apply(query, navigator.permissions, [{ name }]);
    return status instanceof PermissionStatus ? status.state : "unsupported";
  } catch {
    return "unsupported";
  }
}

/** Asks for notification permission (during the click that called it) and reports the new state. */
async function askNotifications(update: (state: PermissionView) => void): Promise<void> {
  const result = await requestNotificationPermission();
  update(result === "default" ? "prompt" : result);
}

function stateLabel(labels: ShellLabels, state: PermissionView): string {
  return { granted: labels.allowed, denied: labels.blocked, prompt: labels.ask, unsupported: labels.unsupported }[
    state
  ];
}

/** Permissions page of Settings: each browser permission the app uses, its state, and Allow where it can ask. */
export function PermissionsPane({
  shell,
  titleId,
  back,
}: PaneProps & { titleId: string; back: () => void }): ReactElement {
  const { labels, appName } = shell;
  const names: readonly ShellPermission[] = shell.handlers().settings?.permissions ?? ["notifications"];
  const [states, setStates] = useState<Readonly<Partial<Record<ShellPermission, PermissionView>>>>({});
  const key = names.join(",");
  useEffect(() => {
    let active = true;
    const wanted = key.split(",");
    const load = async (): Promise<void> => {
      const list = permissionNames.filter((name) => wanted.includes(name));
      const entries = await Promise.all(list.map(async (name) => [name, await queryPermission(name)] as const));
      if (active) setStates(Object.fromEntries(entries));
    };
    void load();
    return () => {
      active = false;
    };
  }, [key]);
  const rows: ReactNode = names.map((name) => {
    const state = states[name];
    return (
      <li key={name} className="metro-charms-permission">
        <span>
          {labels.permissionName(name)}
          <span className="metro-charms-entry-detail">{state ? stateLabel(labels, state) : ""}</span>
        </span>
        {name === "notifications" && state === "prompt" && (
          <button
            type="button"
            className="metro-target metro-charms-chip"
            onClick={() => {
              void askNotifications((result) => setStates((current) => ({ ...current, notifications: result })));
            }}
          >
            {labels.allow}
          </button>
        )}
      </li>
    );
  });
  return (
    <>
      <PaneHeader title={labels.permissions} appName={appName} labels={labels} titleId={titleId} onBack={back} />
      <ul className="metro-charms-list">{rows}</ul>
    </>
  );
}
