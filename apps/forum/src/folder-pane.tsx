import { Icon, classes } from "@nmnmcc/metro-core";
import { useTilt } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import type { AccountId, FolderId } from "./model.js";
import { folderName, isSystemFolder, quickViewNames, quickViews, systemFolders } from "./model.js";
import { RoundButton } from "./parts.js";
import { accountById, accounts } from "./seed.js";
import { countIn, personName, unreadIn, useMail } from "./store.js";
import type { Source } from "./store.js";

export interface MoveMode {
  readonly count: number;
  readonly from: Source;
  readonly onMove: (folder: FolderId) => void;
  readonly onCancel: () => void;
}

function FolderButton({
  label,
  count,
  current,
  disabled = false,
  onSelect,
  children,
}: {
  label: string;
  count: number;
  current: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children?: ReactNode;
}): ReactElement {
  const tilt = useTilt<HTMLButtonElement>({ disabled });
  return (
    <li>
      <button
        ref={tilt}
        type="button"
        className="mail-folder metro-target"
        aria-current={current ? "page" : undefined}
        disabled={disabled}
        onClick={onSelect}
      >
        {children}
        <span className="mail-folder-name">{label}</span>
        {count > 0 && (
          <span className="mail-folder-count">
            {count}
            <span className="mail-visually-hidden"> {count === 1 ? "item" : "items"}</span>
          </span>
        )}
      </button>
    </li>
  );
}

/** The folder pane: the account, Inbox, favorite people, quick views, folders and the other accounts. */
export function FolderPane({
  account,
  source,
  onSelectSource,
  onSelectAccount,
  onBack,
  move,
}: {
  account: AccountId;
  source: Source;
  onSelectSource: (source: Source) => void;
  onSelectAccount: (account: AccountId) => void;
  onBack?: (() => void) | undefined;
  move: MoveMode | null;
}): ReactElement {
  const mail = useMail();
  const current = accountById(account);
  const name = mail.settings.accountNames[account];
  const [browsing, setBrowsing] = useState(
    () => source !== "inbox" && (isSystemFolder(source) || source.startsWith("folder:")),
  );
  const moveNav = useRef<HTMLElement>(null);
  const moving = move !== null;
  useLayoutEffect(() => {
    if (moving) moveNav.current?.focus();
  }, [moving]);
  const folders: FolderId[] = [
    ...systemFolders.filter((folder) => folder !== "inbox"),
    ...current.folders.map((folder): FolderId => `folder:${folder}`),
  ];
  const badge = (folder: FolderId): number =>
    folder === "drafts" || folder === "outbox" ? countIn(mail, account, folder) : unreadIn(mail, account, folder);

  if (move) {
    const targets: FolderId[] = ["inbox", ...folders.filter((folder) => folder !== "drafts" && folder !== "outbox")];
    return (
      <div className="metro-theme--dark mail-folders mail-folders--move">
        <nav ref={moveNav} tabIndex={-1} aria-label="Move to folder" className="mail-folders-scroll">
          <header className="mail-folders-header">
            <h2 className="mail-folders-title">Move to</h2>
            <p className="mail-folders-address">
              {move.count === 1 ? "Choose a folder for 1 message" : `Choose a folder for ${move.count} messages`}
            </p>
          </header>
          <ul className="mail-folder-list">
            {targets.map((folder) => (
              <FolderButton
                key={folder}
                label={folderName(folder)}
                count={0}
                current={false}
                disabled={folder === move.from}
                onSelect={() => move.onMove(folder)}
              >
                <Icon name="folder" className="mail-folder-glyph" />
              </FolderButton>
            ))}
          </ul>
          <div className="mail-folders-cancel">
            <button type="button" className="mail-folders-cancel-button metro-target" onClick={move.onCancel}>
              Cancel
            </button>
          </div>
        </nav>
      </div>
    );
  }

  if (browsing) {
    return (
      <div className="metro-theme--dark mail-folders">
        <nav aria-label="All folders" className="mail-folders-scroll">
          <header className="mail-folders-header mail-folders-header--back">
            <RoundButton icon="back" label="Back to Inbox and favorites" onClick={() => setBrowsing(false)} />
            <h2 className="mail-folders-title" data-metro-page-heading={onBack ? "" : undefined} tabIndex={-1}>
              Folders
            </h2>
          </header>
          <ul className="mail-folder-list">
            {(["inbox", ...folders] as FolderId[]).map((folder) => (
              <FolderButton
                key={folder}
                label={folderName(folder)}
                count={badge(folder)}
                current={source === folder}
                onSelect={() => onSelectSource(folder)}
              />
            ))}
          </ul>
        </nav>
      </div>
    );
  }

  return (
    <div className="metro-theme--dark mail-folders">
      <nav aria-label="Folders" className="mail-folders-scroll">
        <header className={classes("mail-folders-header", onBack && "mail-folders-header--back")}>
          {onBack && <RoundButton icon="back" label="Back to messages" onClick={onBack} />}
          <div className="mail-folders-account">
            <h2 className="mail-folders-title" data-metro-page-heading={onBack ? "" : undefined} tabIndex={-1}>
              {name}
            </h2>
            <p className="mail-folders-address">{current.owner.address}</p>
          </div>
        </header>
        <ul className="mail-folder-list mail-folder-list--inbox">
          <FolderButton
            label="Inbox"
            count={unreadIn(mail, account, "inbox")}
            current={source === "inbox"}
            onSelect={() => onSelectSource("inbox")}
          />
        </ul>
        <h3 className="mail-folders-heading">Favorites</h3>
        <ul className="mail-folder-list">
          {current.favorites.map((address) => {
            const favorite: Source = `person:${address}`;
            return (
              <FolderButton
                key={address}
                label={personName(address)}
                count={unreadIn(mail, account, favorite)}
                current={source === favorite}
                onSelect={() => onSelectSource(favorite)}
              />
            );
          })}
        </ul>
        <h3 className="mail-folders-heading">Quick views</h3>
        <ul className="mail-folder-list">
          {quickViews.map((view) => {
            const quick: Source = `quick:${view}`;
            return (
              <FolderButton
                key={view}
                label={quickViewNames[view]}
                count={unreadIn(mail, account, quick)}
                current={source === quick}
                onSelect={() => onSelectSource(quick)}
              />
            );
          })}
        </ul>
        <ul className="mail-folder-list mail-folder-list--more">
          <FolderButton label="Folders" count={0} current={false} onSelect={() => setBrowsing(true)}>
            <Icon name="folder" className="mail-folder-glyph" />
          </FolderButton>
        </ul>
      </nav>
      <nav className="mail-accounts" aria-label="Accounts">
        <ul className="mail-accounts-list">
          {accounts.map((item) => {
            const unread = unreadIn(mail, item.id, "inbox");
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={classes("mail-account", "metro-target")}
                  aria-current={item.id === account ? "true" : undefined}
                  onClick={() => onSelectAccount(item.id)}
                >
                  <span className="mail-account-name">{mail.settings.accountNames[item.id]}</span>
                  {unread > 0 && (
                    <span className="mail-folder-count">
                      {unread}
                      <span className="mail-visually-hidden"> unread</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
