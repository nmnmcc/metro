import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { FolderPane } from "./folder-pane.js";
import type { MoveMode } from "./folder-pane.js";
import { sourceName, useLayout } from "./layout.js";
import type { Pane } from "./layout.js";
import { ListColumn } from "./list-column.js";
import { MailBar } from "./mail-bar.js";
import { useMailKeys, useSync } from "./mail-commands.js";
import type { AccountId, ComposeSearch, FolderId, MailSearch, Message, Source } from "./model.js";
import { readMailFilter, rememberMailFilter, useMailFilterKey, useMailNavigation } from "./navigation.js";
import { ReadingPane } from "./reading-pane.js";
import {
  messagesIn,
  moveTo,
  newId,
  plainText,
  remove,
  setFlagged,
  setRead,
  unreadIn,
  updateSettings,
  useMail,
} from "./store.js";

type RespondMode = NonNullable<ComposeSearch["mode"]>;

/** Picks what to show after messages leave the list: the next one, or the one before. */
function neighbor(list: readonly Message[], ids: readonly string[]): string | undefined {
  const leaving = new Set(ids);
  const first = list.findIndex((message) => leaving.has(message.id));
  if (first < 0) return undefined;
  return (
    list.slice(first).find((message) => !leaving.has(message.id))?.id ??
    list.slice(0, first).findLast((message) => !leaving.has(message.id))?.id
  );
}

function matches(message: Message, needle: string): boolean {
  return `${message.from.name} ${message.from.address} ${message.subject} ${plainText(message.body)}`
    .toLowerCase()
    .includes(needle);
}

/** The mail view: folder pane, message list and reading pane, with the app bar and keyboard commands. */
export function MailView({ pane, search }: { pane: Pane; search: MailSearch }): ReactElement {
  const { layout, platform } = useLayout();
  const nav = useMailNavigation();
  const mail = useMail();
  const account: AccountId = search.account ?? "lumen";
  const source: Source = search.source ?? "inbox";
  const canvas = useRef<HTMLElement>(null);
  const rightClick = useRef(false);
  const keptUnread = useRef<string | null>(null);
  const currentScope = `${account}|${source}`;
  const filterKey = useMailFilterKey(currentScope);

  const [query, setQuery] = useState(() => readMailFilter(filterKey)?.query ?? "");
  const [searching, setSearching] = useState(() => readMailFilter(filterKey)?.searching ?? false);
  const [explicit, setExplicit] = useState<readonly string[] | null>(null);
  const [moving, setMoving] = useState<readonly string[] | null>(null);
  const moveWasOpen = useRef(false);
  const [barOpen, setBarOpen] = useState(false);
  const [scope, setScope] = useState(currentScope);
  if (scope !== currentScope) {
    setScope(currentScope);
    setExplicit(null);
    setMoving(null);
    const saved = readMailFilter(filterKey);
    setQuery(saved?.query ?? "");
    setSearching(saved?.searching ?? false);
  }
  useLayoutEffect(() => {
    if (pane === "list") rememberMailFilter(filterKey, { query, searching });
  }, [filterKey, pane, query, searching]);

  const narrow = layout === "narrow";
  const showFolders = layout === "wide" || pane === "folders" || moving !== null;
  const showList = !narrow || (pane === "list" && !moving);
  const showReader =
    layout === "wide" || (layout === "medium" && pane !== "folders" && !moving) || (narrow && pane === "message");
  const needle = query.trim().toLowerCase();
  const all = messagesIn(mail, account, source);
  const list = needle ? all.filter((message) => matches(message, needle)) : all;
  const opened = list.find(({ id }) => id === search.message);
  let current: Message | undefined;
  if (narrow) current = pane === "message" ? opened : undefined;
  else if (showReader) current = opened ?? list[0];
  const selected = explicit?.filter((id) => list.some((message) => message.id === id));
  const selectedKeys: readonly string[] = selected ?? (current ? [current.id] : []);
  const targets = moving ? [] : selectedKeys;
  const targetMessages = list.filter(({ id }) => targets.includes(id));
  const shown = showReader
    ? selected === undefined
      ? current
      : selected.length === 1
        ? targetMessages[0]
        : undefined
    : undefined;
  const accountName = mail.settings.accountNames[account];
  const title = sourceName(source);
  const inJunk = source === "junk";

  // Mark the message in view as read after a moment, unless the user just marked it unread.
  const shownId = shown?.id;
  const shownUnread = shown ? !shown.read : false;
  useEffect(() => {
    if (moving || !shownId || !shownUnread || keptUnread.current === shownId) return;
    const timer = setTimeout(() => setRead([shownId], true), 700);
    return () => clearTimeout(timer);
  }, [moving, shownId, shownUnread]);

  useLayoutEffect(() => {
    if (moveWasOpen.current && !moving) {
      const root = canvas.current;
      const target =
        root?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') ??
        root?.querySelector<HTMLElement>("[data-metro-page-heading]");
      target?.focus();
    }
    moveWasOpen.current = moving !== null;
  }, [moving]);

  const sync = useSync(account, (id) => nav.go({ account, source: "inbox", message: id }, narrow ? "/message" : "/"));

  const selectSource = (next: Source, nextAccount = account): void => {
    nav.go({ account: nextAccount, source: next }, "/", layout === "wide");
  };

  const openMessage = (message: Message): void => {
    keptUnread.current = null;
    if (message.folder === "drafts") nav.compose({ id: message.id });
    else nav.go({ account, source, message: message.id }, narrow ? "/message" : "/", !narrow);
  };

  const onSelectionChange = (keys: readonly string[]): void => {
    if (narrow) {
      setExplicit(keys.length > 0 ? keys : null);
      if (keys.length > 0) setBarOpen(true);
      return;
    }
    const [only] = keys;
    if (keys.length === 1 && only !== undefined) {
      setExplicit(null);
      if (only !== current?.id) {
        keptUnread.current = null;
        nav.go({ account, source, message: only }, "/", true);
      }
      return;
    }
    if (keys.length === 0 && rightClick.current) return;
    setExplicit(keys);
    if (keys.length > 1) setBarOpen(true);
  };

  const afterLeaving = (ids: readonly string[]): void => {
    setExplicit(null);
    if (narrow) {
      if (pane === "message") nav.back({ account, source });
      return;
    }
    const next = current && !ids.includes(current.id) ? current.id : neighbor(list, ids);
    nav.go({ account, source, ...(next ? { message: next } : {}) }, "/", true);
  };

  const deleteMessages = (ids: readonly string[]): void => {
    if (ids.length === 0) return;
    afterLeaving(ids);
    remove(ids);
  };

  const moveMessages = (ids: readonly string[], folder: FolderId): void => {
    if (ids.length === 0) return;
    afterLeaving(ids);
    moveTo(ids, folder);
    setMoving(null);
  };

  const markRead = (read: boolean): void => {
    if (targets.length === 0) return;
    if (!read && current && targets.includes(current.id)) keptUnread.current = current.id;
    setRead(targets, read);
  };

  const respond = (mode: RespondMode): void => {
    if (!moving && shown && shown.folder !== "drafts") nav.compose({ id: newId("draft"), reply: shown.id, mode });
  };
  const compose = (): void => nav.compose({ id: newId("draft"), account });
  const allFlagged = targetMessages.length > 0 && targetMessages.every((message) => message.flagged);

  useMailKeys(
    {
      compose,
      reply: (everyone) => respond(everyone ? "replyAll" : "reply"),
      forward: () => respond("forward"),
      markRead,
      junk: () => moveMessages(targets, inJunk ? "inbox" : "junk"),
      flag: () => setFlagged(targets, !allFlagged),
      remove: () => deleteMessages(targets),
      sync: sync.run,
      cancel: () => {
        if (!moving) return false;
        setMoving(null);
        return true;
      },
    },
    moving !== null,
  );

  const move: MoveMode | null = moving
    ? {
        count: moving.length,
        from: source,
        onMove: (folder) => moveMessages(moving, folder),
        onCancel: () => setMoving(null),
      }
    : null;

  const unread = unreadIn(mail, account, "inbox");
  const pinKey = `${account}|${source}`;
  const pinned = mail.settings.pinned.includes(pinKey);

  return (
    <div
      className="mail-view"
      data-layout={layout}
      data-pane={pane}
      data-platform={platform}
      data-moving={moving ? "" : undefined}
    >
      <title>{`${title}${unread > 0 ? ` (${unread})` : ""} - ${accountName} - Mail`}</title>
      {showFolders && (
        <FolderPane
          onBack={pane === "folders" && layout !== "wide" ? () => nav.back(search) : undefined}
          account={account}
          source={source}
          move={move}
          onSelectSource={(next) => selectSource(next)}
          onSelectAccount={(next) => selectSource("inbox", next)}
        />
      )}
      <main ref={canvas} className="mail-canvas" inert={moving !== null}>
        {showList && (
          <ListColumn
            layout={layout}
            accountName={accountName}
            title={title}
            source={source}
            listKey={scope}
            messages={list}
            query={query}
            onQueryChange={(next) => {
              setQuery(next);
              setExplicit(null);
            }}
            searching={searching}
            onSearchingChange={setSearching}
            syncing={sync.syncing}
            selectedKeys={narrow ? (selected ?? []) : selectedKeys}
            onSelectionChange={onSelectionChange}
            onOpen={narrow ? openMessage : undefined}
            onToggleFlag={(message) => setFlagged([message.id], !message.flagged)}
            onDelete={(message) => deleteMessages([message.id])}
            onPointerButton={(button) => {
              rightClick.current = button === 2;
            }}
            moving={moving ? moving.length : null}
            onFolders={pane === "folders" ? undefined : () => nav.go(search, "/folders")}
            onCompose={compose}
          />
        )}
        {showReader && (
          <div className="mail-reader-column">
            <ReadingPane
              message={shown}
              selectedCount={selectedKeys.length}
              commands={{
                onNew: compose,
                onRespond: shown && shown.folder !== "drafts" ? respond : undefined,
                onDelete: targets.length > 0 ? () => deleteMessages(targets) : undefined,
              }}
              onEditDraft={(message) => nav.compose({ id: message.id })}
              onBack={narrow ? () => nav.back({ account, source }) : undefined}
            />
          </div>
        )}
      </main>
      {!moving && (
        <MailBar
          open={barOpen}
          onOpenChange={setBarOpen}
          canvasRef={canvas}
          sticky={selected !== undefined && selected.length > 1}
          status={selected && selected.length > 1 ? `${selected.length} selected` : undefined}
          showSelection={pane !== "folders" || layout === "wide"}
          list={list}
          targets={targetMessages}
          inJunk={inJunk}
          pinName={`${title} - ${accountName}`}
          pinned={pinned}
          syncing={sync.syncing}
          onPin={() =>
            updateSettings((settings) => ({
              ...settings,
              pinned: pinned ? settings.pinned.filter((item) => item !== pinKey) : [...settings.pinned, pinKey],
            }))
          }
          onSync={sync.run}
          onSelectAll={showList ? () => setExplicit(list.map(({ id }) => id)) : undefined}
          onClearSelection={
            selected && selected.length > 0
              ? () => {
                  setExplicit(null);
                  setBarOpen(false);
                }
              : undefined
          }
          onMove={() => {
            setMoving(targets);
            setBarOpen(false);
          }}
          onDelete={deleteMessages}
          onJunk={() => moveMessages(targets, inJunk ? "inbox" : "junk")}
          onMarkRead={markRead}
          onFlag={(flagged) => setFlagged(targets, flagged)}
        />
      )}
    </div>
  );
}
