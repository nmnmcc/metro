import { ListView } from "@nmnmcc/metro-collections";
import type { ItemState } from "@nmnmcc/metro-collections";
import { Icon, useMetroPlatform } from "@nmnmcc/metro-core";
import type { MouseEvent, PointerEvent, ReactElement } from "react";

import { listDate } from "./format.js";
import type { Message } from "./model.js";
import { plainText } from "./store.js";

export interface MessageListProps {
  readonly label: string;
  readonly messages: readonly Message[];
  readonly selectedKeys: readonly string[];
  readonly onSelectionChange: (keys: readonly string[]) => void;
  /** Narrow layouts open a message on a tap; wide layouts show the selected message. */
  readonly onOpen?: ((message: Message) => void) | undefined;
  readonly onToggleFlag: (message: Message) => void;
  readonly onDelete: (message: Message) => void;
  readonly showRecipients: boolean;
  readonly drafts: boolean;
}

function stop(event: PointerEvent | MouseEvent): void {
  event.stopPropagation();
}

function rowName(message: Message, showRecipients: boolean): string {
  return showRecipients ? message.to.map(({ name }) => name).join("; ") || "(No recipients)" : message.from.name;
}

function MessageRow({
  message,
  state,
  selecting,
  showRecipients,
  draft,
  onToggleSelect,
  onToggleFlag,
  onDelete,
}: {
  message: Message;
  state: ItemState;
  selecting: boolean;
  showRecipients: boolean;
  draft: boolean;
  onToggleSelect: () => void;
  onToggleFlag: () => void;
  onDelete: () => void;
}): ReactElement {
  const title = rowName(message, showRecipients);
  const preview = plainText(message.body);
  return (
    <div
      className="mail-item"
      data-unread={!message.read || undefined}
      data-selecting={selecting || undefined}
      data-selected={state.selected || undefined}
    >
      <span
        className="mail-item-check"
        aria-hidden="true"
        onPointerDown={stop}
        onClick={(event) => {
          stop(event);
          onToggleSelect();
        }}
      >
        <span className="mail-item-box">{state.selected && <Icon name="check" />}</span>
      </span>
      <span className="mail-item-text">
        <span className="mail-item-top">
          <span className="mail-item-sender">{title}</span>
          <span className="mail-item-icons">
            {message.priority === "high" && (
              <span className="mail-item-priority" title="High importance">
                !
              </span>
            )}
            {message.attachments.length > 0 && <Icon name="attach" label="Has attachments" />}
            {message.flagged && <Icon name="flag" className="mail-item-flag" />}
          </span>
          <time className="mail-item-date" dateTime={message.date}>
            {listDate(message.date)}
          </time>
        </span>
        <span className="mail-item-subject">
          {draft && <span className="mail-item-draft">[Draft] </span>}
          {message.subject || "(No subject)"}
        </span>
        <span className="mail-item-preview">{preview || " "}</span>
        <span className="mail-visually-hidden">
          {[!message.read && "Unread", message.flagged && "Flagged"].filter(Boolean).join(", ")}
        </span>
      </span>
      <span className="mail-item-actions" aria-hidden="true" onPointerDown={stop}>
        <span
          className="mail-item-action"
          title={message.flagged ? "Clear flag" : "Flag"}
          onClick={(event) => {
            stop(event);
            onToggleFlag();
          }}
        >
          <Icon name="flag" />
        </span>
        <span
          className="mail-item-action"
          title="Delete"
          onClick={(event) => {
            stop(event);
            onDelete();
          }}
        >
          <Icon name="delete" />
        </span>
      </span>
    </div>
  );
}

/** The message list: sender, subject, a preview line and the date, newest first. */
export function MessageList({
  label,
  messages,
  selectedKeys,
  onSelectionChange,
  onOpen,
  onToggleFlag,
  onDelete,
  showRecipients,
  drafts,
}: MessageListProps): ReactElement {
  const platform = useMetroPlatform();
  const selecting = selectedKeys.length > 1 || (onOpen !== undefined && selectedKeys.length > 0);
  const toggle = (key: string): void => {
    onSelectionChange(
      selectedKeys.includes(key) ? selectedKeys.filter((item) => item !== key) : [...selectedKeys, key],
    );
  };
  return (
    <div className="mail-list">
      <ListView<Message>
        aria-label={label}
        items={messages}
        getKey={(message) => message.id}
        getLabel={(message) =>
          [
            rowName(message, showRecipients),
            message.subject || "(No subject)",
            !message.read && "Unread",
            message.flagged && "Flagged",
            message.attachments.length > 0 && "Has attachments",
            message.priority === "high" && "High importance",
          ]
            .filter(Boolean)
            .join(", ")
        }
        selectionMode="extended"
        selectionEntry={platform === "phone" ? "edge" : "always"}
        selectedKeys={selectedKeys}
        onSelectionChange={onSelectionChange}
        onItemClick={onOpen ? (message) => onOpen(message) : undefined}
        estimatedItemSize={96}
        renderItem={(message, state) => (
          <MessageRow
            message={message}
            state={state}
            selecting={selecting}
            showRecipients={showRecipients}
            draft={drafts}
            onToggleSelect={() => toggle(message.id)}
            onToggleFlag={() => onToggleFlag(message)}
            onDelete={() => onDelete(message)}
          />
        )}
      />
    </div>
  );
}
