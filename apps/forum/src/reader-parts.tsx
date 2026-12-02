import { photo } from "@metro-demo/photos";
import { Icon } from "@nmnmcc/metro-core";
import { Menu, MenuItem } from "@nmnmcc/metro-overlays";
import { useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { fileSize, fullDate } from "./format.js";
import { FileIcon } from "./icons.js";
import type { Attachment, Message, Person } from "./model.js";
import { Avatar, RoundButton } from "./parts.js";

export type RespondMode = "reply" | "replyAll" | "forward";

function Recipients({ label, people }: { label: string; people: readonly Person[] }): ReactNode {
  if (people.length === 0) return null;
  return (
    <p className="mail-reader-recipients">
      <span className="mail-reader-recipients-label">{label}: </span>
      {people.map((person, index) => (
        <span key={person.address} title={person.address}>
          {person.name}
          {index < people.length - 1 && "; "}
        </span>
      ))}
    </p>
  );
}

export function AttachmentTile({ attachment }: { attachment: Attachment }): ReactElement {
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useLayoutEffect(() => () => clearTimeout(timer.current), []);
  return (
    <li className="mail-attachment">
      <button
        type="button"
        className="mail-attachment-button metro-press"
        onClick={() => {
          if (state !== "idle") return;
          setState("loading");
          timer.current = setTimeout(() => setState("done"), 900);
        }}
      >
        <span className="mail-attachment-thumb" aria-hidden="true">
          {attachment.photo ? <img src={photo(attachment.photo)} alt="" /> : <FileIcon kind={attachment.kind} />}
        </span>
        <span className="mail-attachment-text">
          <span className="mail-attachment-name">{attachment.name}</span>
          <span className="mail-attachment-size">
            {state === "loading" ? "Downloading…" : state === "done" ? "Downloaded" : fileSize(attachment.size)}
          </span>
        </span>
      </button>
    </li>
  );
}

export interface ReaderCommandsProps {
  readonly onNew: () => void;
  readonly onRespond?: ((mode: RespondMode) => void) | undefined;
  readonly onDelete?: (() => void) | undefined;
}

/** New, Respond and Delete at the top end of the reading pane. */
export function ReaderCommands({ onNew, onRespond, onDelete }: ReaderCommandsProps): ReactElement {
  return (
    <div className="mail-reader-commands">
      <RoundButton icon="add" label="New" onClick={onNew} />
      {onRespond ? (
        <Menu placement="bottom" trigger={<RoundButton icon="reply" label="Respond" />} className="mail-respond-menu">
          <MenuItem onClick={() => onRespond("reply")}>Reply</MenuItem>
          <MenuItem onClick={() => onRespond("replyAll")}>Reply all</MenuItem>
          <MenuItem onClick={() => onRespond("forward")}>Forward</MenuItem>
        </Menu>
      ) : (
        <RoundButton icon="reply" label="Respond" disabled />
      )}
      <RoundButton icon="delete" label="Delete" onClick={onDelete} disabled={!onDelete} />
    </div>
  );
}

/** Subject, sender with picture, recipients and the date. */
export function ReaderHeader({ message, pageHeading }: { message: Message; pageHeading: boolean }): ReactElement {
  return (
    <header className="mail-reader-header">
      <h2
        id={`subject-${message.id}`}
        className="mail-reader-subject"
        data-metro-page-heading={pageHeading ? "" : undefined}
        tabIndex={pageHeading ? -1 : undefined}
      >
        {message.subject || "(No subject)"}
      </h2>
      <div className="mail-reader-from">
        <Avatar person={message.from} category={message.category} size="large" />
        <div className="mail-reader-sender">
          <span className="mail-reader-name">{message.from.name}</span>
          <span className="mail-reader-address">{message.from.address}</span>
        </div>
      </div>
      <Recipients label="To" people={message.to} />
      <Recipients label="Cc" people={message.cc} />
      <p className="mail-reader-date">
        <time dateTime={message.date}>{fullDate(message.date)}</time>
        {message.flagged && (
          <span className="mail-reader-flag">
            <Icon name="flag" /> Flagged
          </span>
        )}
        {message.priority === "high" && <span className="mail-reader-priority">High importance</span>}
      </p>
    </header>
  );
}
