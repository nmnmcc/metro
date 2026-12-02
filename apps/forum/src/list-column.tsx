import { ProgressBar, TextField } from "@nmnmcc/metro-controls";
import type { ReactElement } from "react";

import type { LayoutMode } from "./layout.js";
import { MessageList } from "./message-list.js";
import type { Message, Source } from "./model.js";
import { RoundButton } from "./parts.js";

export interface ListColumnProps {
  readonly layout: LayoutMode;
  readonly accountName: string;
  readonly title: string;
  readonly source: Source;
  readonly listKey: string;
  readonly messages: readonly Message[];
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly searching: boolean;
  readonly onSearchingChange: (searching: boolean) => void;
  readonly syncing: boolean;
  readonly selectedKeys: readonly string[];
  readonly onSelectionChange: (keys: readonly string[]) => void;
  readonly onOpen: ((message: Message) => void) | undefined;
  readonly onToggleFlag: (message: Message) => void;
  readonly onDelete: (message: Message) => void;
  readonly onPointerButton: (button: number) => void;
  readonly moving: number | null;
  readonly onFolders: (() => void) | undefined;
  readonly onCompose: () => void;
}

function focusOnMount(element: HTMLInputElement | HTMLTextAreaElement | null): void {
  element?.focus();
}

/** The message list column: account and folder name, search, sync progress and the messages. */
export function ListColumn(props: ListColumnProps): ReactElement {
  const { layout, title, source, messages, query } = props;
  const needle = query.trim();
  return (
    <section className="mail-list-column" aria-labelledby="mail-list-title">
      <header className="mail-list-header">
        {props.onFolders && layout !== "wide" && (
          <RoundButton icon="back" label="Folders" className="mail-folders-button" onClick={props.onFolders} />
        )}
        <h1 id="mail-list-title" className="mail-list-title" data-metro-page-heading tabIndex={-1}>
          <span className="mail-list-account">{props.accountName}</span>
          <span className="mail-list-folder">{title}</span>
        </h1>
        <div className="mail-list-tools">
          <RoundButton
            icon="search"
            label="Search"
            aria-expanded={props.searching}
            onClick={() => {
              props.onSearchingChange(!props.searching);
              props.onQueryChange("");
            }}
          />
          {layout === "narrow" && <RoundButton icon="add" label="New" onClick={props.onCompose} />}
        </div>
      </header>
      {props.searching && (
        <search className="mail-search">
          <TextField
            type="search"
            aria-label={`Search ${title}`}
            placeholder={`Search ${title}`}
            value={query}
            onValueChange={props.onQueryChange}
            ref={focusOnMount}
          />
        </search>
      )}
      <div className="mail-sync" aria-live="polite">
        {props.syncing && <ProgressBar indeterminate aria-label="Syncing" />}
      </div>
      {messages.length === 0 ? (
        <p className="mail-list-empty">
          {needle
            ? `No results for “${needle}”`
            : source === "inbox"
              ? "You're all caught up."
              : "There aren't any messages here."}
        </p>
      ) : (
        <div className="mail-list-wrap" onPointerDownCapture={(event) => props.onPointerButton(event.button)}>
          <MessageList
            key={props.listKey}
            label={`${title}, ${messages.length} messages`}
            messages={messages}
            selectedKeys={props.selectedKeys}
            onSelectionChange={props.onSelectionChange}
            onOpen={props.onOpen}
            onToggleFlag={props.onToggleFlag}
            onDelete={props.onDelete}
            showRecipients={source === "sent" || source === "drafts" || source === "outbox"}
            drafts={source === "drafts"}
          />
        </div>
      )}
      {props.moving !== null && (
        <div className="mail-move-shade">
          <p>Choose a folder to move {props.moving === 1 ? "this message" : `${props.moving} messages`} to.</p>
        </div>
      )}
    </section>
  );
}
