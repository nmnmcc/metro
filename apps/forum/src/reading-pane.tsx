import { Button, Link } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import { enterContent } from "@nmnmcc/metro-motion";
import type { ReactElement } from "react";

import { MessageBody } from "./message-body.js";
import type { Block, Message } from "./model.js";
import { RoundButton } from "./parts.js";
import { AttachmentTile, ReaderCommands, ReaderHeader } from "./reader-parts.js";
import type { ReaderCommandsProps } from "./reader-parts.js";
import { showImages, useMail } from "./store.js";

function enterOnMount(element: HTMLDivElement | null): void {
  if (element) void enterContent(element.children);
}

function hasRemoteImages(blocks: readonly Block[]): boolean {
  return blocks.some((block) =>
    block.type === "image" ? block.remote === true : block.type === "quote" && hasRemoteImages(block.blocks),
  );
}

/** The reading pane: subject, sender, recipients, date, attachments and the message. */
export function ReadingPane({
  message,
  commands,
  onEditDraft,
  selectedCount,
  onBack,
}: {
  message: Message | undefined;
  commands: ReaderCommandsProps;
  onEditDraft: (message: Message) => void;
  selectedCount: number;
  /** Narrow layouts show Back to the list. */
  onBack?: (() => void) | undefined;
}): ReactElement {
  const mail = useMail();
  const key = message?.id ?? `none-${selectedCount}`;
  const top = (
    <>
      {onBack && (
        <div className="mail-reader-back">
          <RoundButton icon="back" label="Back" onClick={onBack} />
        </div>
      )}
      <ReaderCommands {...commands} />
    </>
  );

  if (!message) {
    return (
      <section className="mail-reader mail-reader--empty" aria-label="Reading pane">
        {top}
        <div key={key} ref={enterOnMount} className="mail-reader-content">
          <p className="mail-reader-placeholder">
            {selectedCount > 1 ? `${selectedCount} messages selected` : "No messages selected"}
          </p>
        </div>
      </section>
    );
  }

  const imagesShown = mail.settings.autoImages || mail.imagesShown.includes(message.id);
  const blocked = !imagesShown && hasRemoteImages(message.body) && message.folder !== "junk";

  return (
    <article className="mail-reader" aria-labelledby={`subject-${message.id}`}>
      {top}
      <div key={key} ref={enterOnMount} className="mail-reader-content">
        <ReaderHeader message={message} />
        {message.folder === "drafts" && (
          <div className="mail-reader-banner">
            <span>This message hasn&apos;t been sent.</span>
            <Button onClick={() => onEditDraft(message)}>Edit draft</Button>
          </div>
        )}
        {message.folder === "junk" && (
          <div className="mail-reader-banner" role="note">
            <Icon name="warning" />
            <span>This message was moved to Junk. Links and pictures in it are turned off.</span>
          </div>
        )}
        {blocked && (
          <div className="mail-reader-banner">
            <span>Some pictures in this message weren&apos;t downloaded.</span>
            <Link
              href="#"
              onClick={(event) => {
                event.preventDefault();
                showImages(message.id);
              }}
            >
              Download pictures
            </Link>
          </div>
        )}
        {message.attachments.length > 0 && (
          <section className="mail-attachments" aria-label="Attachments">
            <p className="mail-attachments-summary">
              {message.attachments.length === 1 ? "1 attachment" : `${message.attachments.length} attachments`}
            </p>
            <ul className="mail-attachment-list">
              {message.attachments.map((attachment) => (
                <AttachmentTile key={attachment.id} attachment={attachment} />
              ))}
            </ul>
          </section>
        )}
        <MessageBody blocks={message.body} imagesShown={imagesShown && message.folder !== "junk"} />
      </div>
    </article>
  );
}
